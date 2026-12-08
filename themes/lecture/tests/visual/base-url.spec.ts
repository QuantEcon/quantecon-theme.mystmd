import { test, expect, type Page } from "@playwright/test";

/**
 * The head links whose href has to carry the site's base URL: the icon and
 * the consumer's `/myst-theme.css`. The shared Document emits both
 * (packages/common/components/Document.tsx), on every page and on the root
 * error page (packages/common/components/ErrorBoundary.tsx). No route's
 * `links()` may declare them: `links()` cannot see the base URL, so a
 * root-absolute icon there sat beside the Document's on every page and 404ed
 * on a site under a sub-path (#235).
 *
 * Runs in the `static-chrome` project against three of the servers in
 * playwright.config.ts: the main fixture under `myst start`, its static build
 * at the domain root, and the no-thebe fixture built for /qe-site and served
 * under it with nothing at the domain root, as a GitHub Pages project site
 * is.
 */
const live = `http://localhost:${process.env.PORT || "3111"}`;
const atRoot = `http://localhost:${process.env.STATIC_PORT || "3114"}`;
const underBase = `http://localhost:${process.env.BASE_PATH_PORT || "3115"}`;

/** One icon and one consumer stylesheet, under `base`, and both load. */
async function expectHeadLinks(page: Page, base: string) {
  const icon = page.locator('head link[rel~="icon"]');
  await expect(icon, "exactly one icon link").toHaveCount(1);
  await expect(icon).toHaveAttribute("href", `${base}/favicon.ico`);
  const css = page.locator('head link[rel="stylesheet"][href$="/myst-theme.css"]');
  await expect(css, "exactly one consumer stylesheet").toHaveCount(1);
  await expect(css).toHaveAttribute("href", `${base}/myst-theme.css`);
  for (const link of [icon, css]) {
    const url = await link.evaluate((el: HTMLLinkElement) => el.href);
    expect((await page.request.get(url)).status(), url).toBe(200);
  }
}

test.describe("Head links under the base URL", () => {
  test("myst start: a page and a missing page", async ({ page }) => {
    for (const path of ["/", "/features"]) {
      await page.goto(`${live}${path}`, { waitUntil: "load" });
      await expectHeadLinks(page, "");
    }
    // A missing page is the page route's error page, inside the site.
    const response = await page.goto(`${live}/no-such-page`, { waitUntil: "load" });
    expect(response?.status()).toBe(404);
    await expectHeadLinks(page, "");
  });

  test("static build at the domain root", async ({ page }) => {
    for (const path of ["/", "/features/"]) {
      await page.goto(`${atRoot}${path}`, { waitUntil: "load" });
      await expectHeadLinks(page, "");
    }
  });

  test("static build under a sub-path", async ({ page }) => {
    // Nothing is served at the domain root, so a link that drops the base
    // breaks here as it does on the deployed site.
    expect((await page.request.get(`${underBase}/favicon.ico`)).status()).toBe(404);
    for (const path of ["/qe-site/", "/qe-site/outline/"]) {
      await page.goto(`${underBase}${path}`, { waitUntil: "load" });
      await expectHeadLinks(page, "/qe-site");
    }
  });
});
