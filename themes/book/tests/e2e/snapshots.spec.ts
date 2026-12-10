import { test, expect, type Page } from '@playwright/test';

/**
 * Full-page pixel snapshots of the fixture book: the four page types, light
 * and dark, so that a visual change to the theme fails CI as one to the
 * lecture theme does. The settings follow the lecture theme's
 * tests/visual/theme.spec.ts, with two differences.
 *
 * - A pixel counts as changed at a much smaller colour difference
 *   (`threshold` 0.02, not Playwright's 0.2). The book's palette is a set of
 *   close warm greys, and at 0.2 a change to a token such as `--qb-paper`
 *   (#faf8f3 to #f4efe4) changes no pixel by enough to count.
 * - On CI the budget is 100 pixels, not 1% of the page. CI compares against
 *   baselines it rendered on the same image. A colour token governs a small
 *   share of a page: the ink, the accent, the links and the rules are each
 *   under 1% of every page here, so a 1% budget lets their changes through.
 *   Measured on the fixture, a shift of about 5% in one token moves at least
 *   196 pixels on every page it appears on (`--qb-faint` on the contents
 *   page). Elsewhere a different Chromium build draws the same page 6,000 to
 *   17,000 pixels apart, so a local run keeps the lecture's 1%. That catches
 *   layout and surface changes, not most colour tokens.
 *
 * The baselines are platform-suffixed (`chromium-linux`): font rendering
 * differs across systems, so CI (ubuntu-24.04) compares against pixels it
 * rendered itself. Commenting `/update-snapshots` on a pull request refreshes
 * them (.github/workflows/update-snapshots.yml). The first local run on
 * another platform fails while it writes its own `chromium-<platform>` set,
 * which .gitignore keeps out of commits.
 */

const budget = process.env.CI ? { maxDiffPixels: 100 } : { maxDiffPixelRatio: 0.01 };

const pages = [
  { name: 'cover', path: '/' },
  { name: 'contents', path: '/contents/' },
  { name: 'chapter', path: '/ch-one/' },
  { name: 'chapter-code', path: '/ch-two/' },
];

/**
 * Waits until the page has hydrated and its fonts and images have settled.
 * Code is highlighted on the client, so the page must have hydrated. React
 * Router's `<ScrollRestoration>` sets `history.scrollRestoration` in an
 * effect, which runs once the hydrated page is committed. Waiting on that,
 * not on a highlighted token, holds whatever a code card says: one holding
 * `x = 1`, or plain text, has no keyword.
 */
async function settle(page: Page) {
  await page.waitForLoadState('load');
  await page.waitForFunction(() => history.scrollRestoration === 'manual');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.waitForFunction(() => Array.from(document.images).every((img) => img.complete));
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
          ...budget,
          threshold: 0.02,
          animations: 'disabled',
        });
      });
    }
  });
}
