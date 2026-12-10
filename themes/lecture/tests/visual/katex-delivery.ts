import { expect, type Page, type Response } from "@playwright/test";

/**
 * KaTeX, delivered from a real build: its stylesheet in the root CSS and its
 * fonts from the theme's own `_assets/` (packages/common/katex.ts). The theme
 * imports that module only for its side effect, so the production build drops
 * it, and the stylesheet with it, if packages/common/package.json stops
 * listing it under `sideEffects`; the page still renders, with unstyled maths.
 * packages/common/tests/unit/katex.test.mjs pins the wiring; this checks the
 * result. Used by theme.spec.ts (`myst start`) and static.spec.ts (the static
 * build).
 */
export async function expectKatexDelivered(page: Page, path: string) {
  const fonts: Response[] = [];
  page.on("response", (response) => {
    if (/\/KaTeX_[^/]*\.(woff2?|ttf)(\?|$)/.test(response.url())) fonts.push(response);
  });
  await page.goto(path, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);

  // A stylesheet the page links holds KaTeX's rules and its @font-face faces.
  const hrefs = await page
    .locator('head link[rel="stylesheet"]')
    .evaluateAll((links) => links.map((link) => (link as HTMLLinkElement).href));
  const sheets = await Promise.all(
    hrefs.map(async (href) => (await page.request.get(href)).text())
  );
  expect(
    sheets.some(
      (css) =>
        /\.katex\s*\{/.test(css) && /@font-face\s*\{[^}]*font-family:\s*["']?KaTeX_/.test(css)
    ),
    `KaTeX's rules and @font-face in one of:\n${hrefs.join("\n")}`
  ).toBe(true);

  // The maths is set in KaTeX's faces ...
  const family = await page
    .locator(".katex")
    .first()
    .evaluate((el) => getComputedStyle(el).fontFamily);
  expect(family).toMatch(/KaTeX_/);
  // ... which the browser fetched and loaded.
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.fonts]
          .filter((face) => face.family.includes("KaTeX_") && face.status === "loaded")
          .map((face) => face.family)
      )
    )
    .not.toEqual([]);
  expect(fonts.length, "KaTeX font requests").toBeGreaterThan(0);
  for (const response of fonts) expect(response.status(), response.url()).toBe(200);
}
