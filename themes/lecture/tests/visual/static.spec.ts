import { test, expect, type Page } from "@playwright/test";

/**
 * Static-build guard -- runs in the `static-chrome` project only,
 * against a `myst build --html` of the fixture served by a plain file server
 * (tests/visual/serve-static.sh). That is the shape a production site
 * deploys in, and the one the `myst start` harness structurally cannot see:
 * under `myst start` every loader is live, so the router's loader requests
 * return data and the defects below do not exist.
 *
 * The bug: a static build still hydrates a loader-bearing data router.
 * Pressing Back after an in-page anchor removes the hash, which React Router
 * does not treat as a hash-only navigation, so the loaders re-run, the host
 * cannot answer the loader request, and the page falls into an error screen.
 * Guarded by the `shouldRevalidate` exports in packages/common/revalidate.ts.
 *
 * React Router requests a route's loader data at `<path>.data`, or at
 * `<path>/_.data` when the path ends in a slash (`/_.data` for the site root).
 */

/** Same-document fragment navigations must leave the JS context intact. */
const MARKER = "__qeStaticGuardMarker";

function watch(page: Page) {
  const dataRequests: string[] = [];
  const pageErrors: string[] = [];
  page.on("request", (req) => {
    if (/\.data(\?|$)/.test(req.url())) dataRequests.push(req.url());
  });
  page.on("pageerror", (err) => pageErrors.push(err.message));
  return { dataRequests, pageErrors };
}

async function open(page: Page, path: string) {
  await page.goto(path, { waitUntil: "load" });
  await page.evaluate((key) => {
    (window as unknown as Record<string, unknown>)[key] = true;
  }, MARKER);
  return page.title();
}

const markerSurvives = (page: Page) =>
  page.evaluate((key) => (window as unknown as Record<string, unknown>)[key] === true, MARKER);

/**
 * The failure mode is total, so the assertions can be blunt -- but the error
 * screen only lands once the stray loader fetches have *returned*, so give the
 * router a beat to process them before reading the DOM. The mechanism (any
 * loader request at all) is asserted first, so a regression names itself.
 */
async function expectIntact(page: Page, title: string, watched: ReturnType<typeof watch>) {
  await page.waitForTimeout(1500);
  expect(watched.dataRequests, "a static host cannot answer loader fetches").toEqual([]);
  await expect(page).not.toHaveTitle("Application Error!");
  await expect(page).toHaveTitle(title);
  // The page title lives in the header block, outside `main`, so check the
  // article body itself.
  await expect(page.locator("article main").first()).toBeVisible();
  await expect(page.locator("article main h2").first()).toBeVisible();
  expect(watched.pageErrors).toEqual([]);
}

test.describe("Static build -- in-page anchors", () => {
  test("back after an outline entry keeps the page", async ({ page }) => {
    const watched = watch(page);
    const title = await open(page, "/features/");

    // The outline is built from the DOM after mount, so its presence also
    // proves the client has hydrated before we navigate.
    const entry = page.locator('nav:has-text("On this page") ul a').first();
    await expect(entry).toBeVisible();
    await entry.click();
    await expect(page).toHaveURL(/#./);
    expect(await markerSurvives(page), "outline click must be a same-document navigation").toBe(true);

    await page.goBack();
    await expect(page).toHaveURL(/\/features\/$/);
    await expectIntact(page, title, watched);
  });

  for (const path of ["/", "/features/"]) {
    test(`back after "Top" keeps the page (${path})`, async ({ page }) => {
      const watched = watch(page);
      const title = await open(page, path);

      // A bare fragment, not the provider `Link`: the provider would resolve
      // against the un-slashed SSR pathname and turn "Top" into a full reload
      // through a 301 on every lecture page.
      const top = page.locator(".qe-back-to-top a");
      await expect(top).toHaveAttribute("href", "#top");

      await page.evaluate(() => window.scrollTo(0, 600));
      await expect(top).toHaveCSS("opacity", "1");
      await top.click();
      await expect(page).toHaveURL(/#top$/);
      expect(await markerSurvives(page), '"Top" must not reload the document').toBe(true);
      expect(await page.evaluate(() => window.scrollY)).toBeLessThan(600);

      await page.goBack();
      await expect(page).not.toHaveURL(/#/);
      await expectIntact(page, title, watched);
    });
  }
});

test.describe("Static build -- font size", () => {
  // Following a link on a static build loads a new document, so what carries a
  // stored size from page to page is the inline script in <head>
  // (app/components/toolbar/fontScale.ts), not the toolbar's components. The
  // next page's scripts are held back until the size is read, so it is the
  // size before hydration.
  test("a stored size holds across a link, before hydration", async ({ page }) => {
    const rootSize = () => page.evaluate(() => getComputedStyle(document.documentElement).fontSize);
    // Stored after this page has loaded, at the default size, so the next
    // page can only have it from storage.
    await page.goto("/", { waitUntil: "load" });
    expect(await rootSize()).toBe("16px");
    await page.evaluate(() => localStorage.setItem("quantecon:font-size", "large"));
    await page.evaluate(() => {
      (window as unknown as Record<string, unknown>).__qeBeforeLink = true;
    });

    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let heldScripts = 0;
    await page.route(/\.m?js(\?|$)/, async (route) => {
      heldScripts++;
      await held;
      await route.continue();
    });
    await page.getByRole("button", { name: "Table of contents" }).click();
    await page.locator('.qe-toc a[href="/features"]').click();
    await page.waitForURL(/\/features\/$/, { waitUntil: "commit" });
    // Parsed, with the app's module scripts still waiting on the network.
    await page.waitForFunction(() => document.readyState === "interactive");
    expect(
      await page.evaluate(
        () => (window as unknown as Record<string, unknown>).__qeBeforeLink === undefined
      ),
      "the link loaded a new document"
    ).toBe(true);
    expect(heldScripts, "the new page's scripts are held").toBeGreaterThan(0);
    // Chromium's default is 16px, so the top step is 17.6px.
    expect(await rootSize(), "the stored size, before hydration").toBe("17.6px");
    // The server rendered the default step, which hydration has not replaced.
    await expect(page.getByRole("button", { name: "Increase font size" })).toBeEnabled();

    release();
    // Hydrated, the control reads the stored step too.
    await expect(page.getByRole("button", { name: "Increase font size" })).toBeDisabled();
    expect(await rootSize()).toBe("17.6px");
  });
});
