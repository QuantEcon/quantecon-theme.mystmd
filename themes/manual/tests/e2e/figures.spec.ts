import { test, expect, type Locator, type Page } from '@playwright/test';
import { hydrated, watchErrors } from './hydrated';
import { DARK_SITE, SITE } from './sites';

/**
 * Images in dark mode (packages/common/styles/figures.css, which the lecture
 * and book themes share) on the fixture's page of figures and plots,
 * elements/figures.ipynb, in light (the fixture under `myst start`) and in
 * dark (its dark-default static build):
 *
 *   - in light mode an image has no background of its own;
 *   - in dark mode each sits on white, with 2px corners and no padding, a
 *     figure's and a code cell's plot alike;
 *   - the class `dark-light` takes the white away. mystmd puts it on the
 *     image or on something around it, so the page has it on a figure, on an
 *     image and on a code cell;
 *   - the card that previews a figure shows it as the page does;
 *   - the theme's own images, the logo at the foot of the contents, have none.
 */

const FIGURES = '/figures/';

const UNCLASSED = ['A figure drawn for a white page', 'A plot drawn for a white page'];
const CLASSED = ['A figure drawn for both modes', 'An image drawn for both modes', 'A plot drawn for both modes'];

const NONE = 'rgba(0, 0, 0, 0)';
const ON_WHITE = { background: 'rgb(255, 255, 255)', corners: '2px', padding: '0px' };
const ON_THE_PAGE = { ...ON_WHITE, background: NONE };

const image = (within: Locator, alt: string) => within.getByAltText(alt, { exact: true });

/** An image's computed background colour, corners and padding. */
const ground = (img: Locator) =>
  img.evaluate((el) => {
    const s = getComputedStyle(el);
    return { background: s.backgroundColor, corners: s.borderRadius, padding: s.padding };
  });

/** Opens the page in the given mode, waits for React to hydrate it, and returns its errors. */
async function open(page: Page, site: string, scheme: string) {
  const errors = watchErrors(page);
  await page.goto(`${site}${FIGURES}`);
  await hydrated(page);
  await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${scheme}\\b`));
  return errors;
}

test.describe('figures in dark mode', () => {
  test('every image sits on white in dark mode, unless it has the class dark-light', async ({ page }) => {
    const main = page.locator('main');
    const light = await open(page, SITE, 'light');
    for (const alt of [...UNCLASSED, ...CLASSED]) {
      expect((await ground(image(main, alt))).background, `${alt}, in light mode`).toBe(NONE);
    }
    expect(light).toEqual([]);

    const errors = await open(page, DARK_SITE, 'dark');
    for (const alt of UNCLASSED) expect(await ground(image(main, alt)), alt).toEqual(ON_WHITE);
    for (const alt of CLASSED) expect(await ground(image(main, alt)), alt).toEqual(ON_THE_PAGE);

    // The theme's own images are outside the page's content.
    const outside = await page
      .locator('img')
      .evaluateAll((imgs) =>
        imgs.filter((i) => !i.closest('.qm-doc')).map((i) => getComputedStyle(i).backgroundColor),
      );
    expect(outside.length, 'images outside the content').toBeGreaterThan(0);
    for (const colour of outside) expect(colour).toBe(NONE);
    expect(errors).toEqual([]);
  });

  test('a card that previews a figure shows it as the page does', async ({ page }) => {
    const errors = await open(page, DARK_SITE, 'dark');
    for (const [id, alt, expected] of [
      ['fig-white', UNCLASSED[0], ON_WHITE],
      ['fig-both', CLASSED[0], ON_THE_PAGE],
    ] as const) {
      await page.locator(`main a.hover-link[href$="#${id}"]`).first().hover();
      const previewed = image(page.locator('.hover-card-content'), alt);
      await expect(previewed).toBeVisible();
      expect(await ground(previewed), alt).toEqual(expected);
      await page.mouse.move(2, 2);
      await expect(previewed).toHaveCount(0);
    }
    expect(errors).toEqual([]);
  });
});
