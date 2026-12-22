import { expect, type Page } from "@playwright/test";

/**
 * A stored Plotly chart, drawn: the fixture's hidden page plotly.ipynb holds
 * a `px.line` chart of two lines as plotly.py 6 stores `fig.show()` in a
 * notebook -- Plotly's JSON (`application/vnd.plotly.v1+json`), its arrays
 * packed as `bdata`, with the figure's template and no PNG. `@myst-theme/jupyter`
 * hands it to jupyterlab-plotly's renderer, which loads the plotly.js chunk the
 * theme bundles and draws the chart as the page loads (given a PNG too, it
 * would show that and draw only on mouseenter). Live compute's Run registers
 * the same renderer and loads the same chunk, so this stands in for it. Used
 * by theme.spec.ts (`myst start`) and static.spec.ts (the static build); the
 * book theme's tests/e2e/thebe.spec.ts checks its own fixture the same way.
 *
 * - The chart is drawn: plotly.js's `.js-plotly-plot` and its `.main-svg`,
 *   and one `.scatterlayer .trace` per line, each with a path drawn.
 * - The output has no "Javascript Error": thebe-core's output area catches a
 *   renderer's failure and prints it there, not to the console.
 * - Nothing on the page throws (`pageerror`).
 * - The mode bar has buttons, and none that sends the chart to the figure's
 *   `plotlyServerURL` (https://plot.ly, as plotly.py sets it): "Share
 *   chart..." in plotly.js 4, which shows it unless `showSendToCloud` is
 *   false, or "Edit in Chart Studio" in plotly.js 2, which did not.
 */
export const PLOTLY_OUTPUT = '#gini-chart [data-name="outputs-container"]';

/** The chart's lines, one trace each (country A and B). */
const LINES = 2;

/** The mode bar's titles for a button that sends the chart to the cloud. */
const SEND_TO_CLOUD = ["Share chart...", "Edit in Chart Studio"];

export async function expectPlotlyDrawn(page: Page, path: string) {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.goto(path, { waitUntil: "load" });

  const output = page.locator(PLOTLY_OUTPUT);
  await expect(output).toHaveCount(1);
  const chart = output.locator(".js-plotly-plot");
  // The chunk is several megabytes, loaded only once the output asks for it.
  await expect(chart.locator(".main-svg").first()).toBeVisible({ timeout: 30_000 });
  const traces = chart.locator(".scatterlayer .trace");
  await expect(traces).toHaveCount(LINES);
  const paths = await traces.evaluateAll((els) =>
    els.map((el) => el.querySelector("path.js-line")?.getAttribute("d") ?? "")
  );
  for (const d of paths) expect(d, "each line is drawn").toMatch(/^M[^L]+L/);

  const buttons = chart.locator(".modebar .modebar-btn");
  expect(await buttons.count(), "the mode bar has its buttons").toBeGreaterThan(0);
  for (const title of SEND_TO_CLOUD) {
    await expect(chart.locator(`.modebar-btn[data-title="${title}"]`), title).toHaveCount(0);
  }

  // The renderer's last steps run once the chart is drawn: give a failure
  // there a moment to reach the output or the page.
  await page.waitForTimeout(1000);
  await expect(output).not.toContainText("Javascript Error");
  expect(errors).toEqual([]);
}
