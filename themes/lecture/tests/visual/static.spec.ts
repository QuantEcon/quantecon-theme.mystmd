import { test, expect, type Page } from "@playwright/test";
import { expectKatexDelivered } from "./katex-delivery";
import { expectPlotlyDrawn } from "./plotly-chart";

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

/**
 * sitemap.xml and robots.txt name each page as the host serves it: in the
 * trailing-slash form, under the base URL. The fixture sets no `site_url`, so
 * their origin is the renderer's own request and names no real host (the
 * `site_url` case is theme.spec.ts's "sitemap-and-robots-from-site-url"). The
 * paths are what this checks, each fetched from this server, which answers a
 * slashless directory URL with a 301 as the hosts sites deploy to do.
 */
test.describe("Static build -- sitemap and robots", () => {
  test("every path they name loads without a redirect", async ({ request }) => {
    const sitemap = await (await request.get("/sitemap.xml")).text();
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
    expect(locs).toEqual(["/", "/features/", "/lists/", "/notebook/"]);
    const style = sitemap.match(/<\?xml-stylesheet [^>]*href="([^"]+)"/)?.[1];
    expect(style, "the sitemap names its stylesheet").toBeDefined();
    const robots = await (await request.get("/robots.txt")).text();
    const listed = robots.match(/^Sitemap: (\S+)$/m)?.[1];
    expect(listed, "robots.txt names the sitemap").toBeDefined();

    for (const path of [...locs, new URL(style!).pathname, new URL(listed!).pathname]) {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status(), `${path} must load without a redirect`).toBe(200);
    }
  });
});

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
      // The fade is on the paragraph around the link, and opacity does not
      // inherit: the link itself reads 1 even while "Top" is hidden.
      const shown = page.locator(".qe-back-to-top");

      // "Top" shows once `useScroll(80)` (app/hooks/useScroll.tsx) sees the
      // page past 80px, and it only looks on a scroll event, from a listener
      // attached after hydration -- which app/entry.client.tsx defers to an
      // idle callback, so `load` does not mean it is there yet, and a scroll
      // that lands first is never seen. So scroll until "Top" shows: back to
      // 0, let a frame dispatch that scroll's event, then down again, so each
      // try fires a fresh one. "Top" showing also proves the page has
      // hydrated before the Back below exercises the router.
      // The theme sets `html { scroll-behavior: smooth }`; an explicit
      // `behavior` overrides it, so each scroll lands at once. A short page
      // clamps below 600, and "Top" needs more than 80px. `toPass` has no
      // timeout of its own, so it gets the default expect timeout.
      await expect(async () => {
        const from = await page.evaluate(async () => {
          window.scrollTo({ top: 0, behavior: "instant" });
          await new Promise(requestAnimationFrame);
          window.scrollTo({ top: 600, behavior: "instant" });
          return window.scrollY;
        });
        expect(from, '"Top" shows only past 80px of scroll').toBeGreaterThan(80);
        await expect(shown).toHaveCSS("opacity", "1", { timeout: 1_000 });
      }).toPass({ timeout: 5_000 });
      await top.click();
      await expect(page).toHaveURL(/#top$/);
      expect(await markerSurvives(page), '"Top" must not reload the document').toBe(true);
      // "Top" is a fragment link to `#top`, the empty marker at the head of
      // the page (app/components/PageContent.tsx), so it does not scroll to
      // 0: the browser brings `#top` to the root's scroll padding (the shared
      // Document's `top`, inline on <html>), which on the fixture's pages
      // leaves the page at a scrollY of 72. The scroll is smooth, so poll for
      // that end state rather than for the first frame that moves.
      await expect
        .poll(
          () =>
            page.evaluate(() => {
              const root = getComputedStyle(document.documentElement);
              const padding = parseFloat(root.scrollPaddingTop) || 0;
              const marker = document.getElementById("top")!;
              return Math.abs(marker.getBoundingClientRect().top - padding);
            }),
          { message: '"Top" must bring #top to the top of the page' }
        )
        .toBeLessThanOrEqual(1);

      await page.goBack();
      await expect(page).not.toHaveURL(/#/);
      await expectIntact(page, title, watched);
    });
  }
});

// KaTeX's stylesheet and fonts in the static build, which the renderer
// re-bases from the route manifest; see tests/visual/katex-delivery.ts.
test.describe("Static build -- maths", () => {
  test("KaTeX's stylesheet and fonts are delivered", async ({ page }) => {
    await expectKatexDelivered(page, "/features/");
  });
});

// A Plotly chart stored in a notebook is drawn on the static build, the shape
// a lecture site deploys in, where the plotly.js chunk is a file the host
// serves; see tests/visual/plotly-chart.ts.
test.describe("Static build -- Plotly", () => {
  test("a stored Plotly chart is drawn", async ({ page }) => {
    await expectPlotlyDrawn(page, "/plotly/");
  });
});

/**
 * `<link rel="prev">` / `<link rel="next">` in the head, from the fixture's toc
 * (intro, the home page; features; lists; notebook). Checked here because the
 * hrefs must name pages as a static host serves them: this server, like the
 * hosts sites deploy to, answers a slashless directory URL with a 301, so a
 * 200 proves each href loads without a redirect.
 */
test.describe("Static build -- prev / next links", () => {
  const HOME = { href: "/", title: "QuantEcon Theme — Visual Fixture" };
  const FEATURES = { href: "/features/", title: "Features" };
  const LISTS = { href: "/lists/", title: "Fancy ordered lists" };
  const cases = [
    { path: "/", prev: undefined, next: FEATURES },
    { path: "/features/", prev: HOME, next: LISTS },
    { path: "/notebook/", prev: LISTS, next: undefined },
  ];

  for (const { path, prev, next } of cases) {
    test(`the head names the page's neighbours (${path})`, async ({ page, request }) => {
      await page.goto(path, { waitUntil: "load" });
      for (const [rel, expected] of [["prev", prev], ["next", next]] as const) {
        const link = page.locator(`head link[rel="${rel}"]`);
        if (!expected) {
          await expect(link, `no ${rel} on ${path}`).toHaveCount(0);
          continue;
        }
        await expect(link).toHaveCount(1);
        await expect(link).toHaveAttribute("href", expected.href);
        await expect(link).toHaveAttribute("title", expected.title);
        const response = await request.get(expected.href, { maxRedirects: 0 });
        expect(response.status(), `${rel} ${expected.href} must load without a redirect`).toBe(200);
      }
    });
  }
});

test.describe("Static build -- contents drawer", () => {
  // A static page lives at `/features/`, with the trailing slash its file
  // path gives it. The drawer matches the current page by slug, not by URL,
  // so its link (to `/features`) is marked here as under `myst start`: in the
  // pre-rendered HTML and still after hydration.
  test("the current page is marked at a trailing-slash URL", async ({ page }) => {
    // The pre-rendered page, parsed but not run (DOMParser runs no scripts),
    // and only the drawer's markup searched.
    const html = await (await page.request.get("/features/")).text();
    const marked = await page.evaluate((source) => {
      const doc = new DOMParser().parseFromString(source, "text/html");
      return Array.from(doc.querySelectorAll('.qe-toc [aria-current="page"]'), (a) =>
        a.getAttribute("href")
      );
    }, html);
    expect(marked, "the pre-rendered drawer marks the /features link alone").toEqual([
      "/features",
    ]);

    // The outline is built after mount, so its presence proves hydration.
    await page.goto("/features/", { waitUntil: "load" });
    await expect(page.locator('nav:has-text("On this page") ul a').first()).toBeVisible();
    const current = page.locator(".qe-toc [aria-current]");
    await expect(current).toHaveCount(1);
    await expect(current).toHaveAttribute("aria-current", "page");
    await expect(current).toHaveText("Features");
  });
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
