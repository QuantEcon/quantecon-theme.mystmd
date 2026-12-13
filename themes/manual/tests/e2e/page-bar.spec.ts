import { test, expect, type Locator, type Page } from '@playwright/test';
import { hydrated, watchErrors } from './hydrated';
import { DARK_SITE, MISSPELT_SITE, SITE, UNGROUPED } from './sites';

/**
 * The page bar (app/components/PageBar.tsx, styles/shell.css): once a page's
 * title has scrolled up under the header, a slim bar under the header, over
 * the reading column, names the page's toc group and title, as the page
 * header has them; it hides again when the title is back in view. At a
 * phone's, a tablet's and a desktop's width, in both modes, on a page in no
 * group and on the home page, which has no bar; and without scripts, under
 * reduced motion and in print, where it never shows.
 */

const WIDTHS = [390, 768, 1280];
/** Below this width the rail is a drawer, and the bar runs the window's width. */
const DRAWER_BELOW = 900;
/** From this width the outline is shown. */
const OUTLINE_FROM = 1200;
/** --qm-header-h and --qm-page-bar-h, in px (styles/tokens.css). */
const HEADER = 56;
const BAR = 36;
/** How far the title's foot is put below, or above, the header's foot. */
const NEAR = 12;
/** A heading's own scroll margin (styles/document.css), and the room a test allows past it. */
const HEADING_MARGIN = 20;
const SLACK = 20;

/** A page in a toc group, as its page header names it. */
const GROUPED = { path: '/review-round/', group: 'Reviewing a lecture', title: 'How a review round works' };
/** A page with several h2s, for the jumps to a heading. */
const HEADINGS = '/reviewing-on-github/';

/** The tokens the bar is drawn in, in each mode (styles/tokens.css). */
const MUTED = { light: 'rgb(85, 97, 111)', dark: 'rgb(155, 168, 181)' };
const FG = { light: 'rgb(22, 32, 42)', dark: 'rgb(227, 233, 239)' };
const HEADER_BG = { light: 'rgba(251, 252, 253, 0.9)', dark: 'rgba(14, 20, 26, 0.88)' };
const RULE = { light: 'rgb(216, 223, 230)', dark: 'rgb(40, 51, 62)' };

const bar = (page: Page) => page.locator('.qm-page-bar');
const group = (page: Page) => bar(page).locator('.qm-page-bar__group');
const barTitle = (page: Page) => bar(page).locator('.qm-page-bar__title');
const title = (page: Page) => page.locator('main article header h1');
const rail = (page: Page) => page.getByRole('navigation', { name: 'Manual contents', includeHidden: true });
const outline = (page: Page) => page.getByRole('navigation', { name: 'On this page' });
const menuButton = (page: Page) => page.getByRole('banner').getByRole('button', { name: 'Contents' });

/**
 * Opens a page and waits for React to hydrate it (tests/e2e/hydrated.ts),
 * and for its fonts, so the title does not move once it has been measured.
 */
async function open(page: Page, url: string) {
  await page.goto(url);
  await hydrated(page);
  await page.evaluate(() => document.fonts.ready);
}

/**
 * Scrolls so that the foot of the page's title is `offset` px below the
 * header's foot, or above it when `offset` is negative.
 */
async function titleFootAt(page: Page, offset: number) {
  const foot = await title(page).evaluate((h) => h.getBoundingClientRect().bottom + window.scrollY);
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(foot - HEADER - offset));
}

/**
 * The bar is in the page, hidden, and stays hidden: it is asserted after
 * the title's observer has had time to report, as the bar would only show
 * after it.
 */
async function expectHidden(page: Page) {
  await expect(bar(page)).toHaveCount(1);
  await page.waitForTimeout(300);
  await expect(bar(page)).toBeHidden();
}

/** The bar is shown, its fade over. */
async function expectShown(page: Page) {
  await expect(bar(page)).toBeVisible();
  await expect(bar(page)).toHaveCSS('opacity', '1');
}

/** Where an element's top is in the page, whatever the scroll, to a hundredth of a pixel. */
const topInPage = (locator: Locator) =>
  locator.evaluate((el) => Math.round((el.getBoundingClientRect().top + window.scrollY) * 100) / 100);

/** The root element, whose scroll padding keeps what a link reaches clear of the header. */
const html = (page: Page) => page.locator('html');
/** A level-2 heading in the text, and a paragraph, whose scroll margins add the bar's height. */
const h2 = (page: Page) => page.locator('main article h2').first();
const paragraph = (page: Page) => page.locator('main article .qm-doc-body p').first();
/** Links in the text, but for the headings' own `#` links. */
const textLinks = (page: Page) => page.locator('main article .qm-doc-body a[href]:not(.qm-heading-anchor)');

/** A heading reached by its link stops below the bar, by its own margin. */
async function expectBelowBar(page: Page, heading: Locator) {
  await expectShown(page);
  const box = (await bar(page).boundingBox())!;
  const foot = box.y + box.height;
  await expect.poll(async () => (await heading.boundingBox())!.y).toBeGreaterThanOrEqual(foot);
  expect((await heading.boundingBox())!.y).toBeLessThan(foot + HEADING_MARGIN + SLACK);
}

for (const width of WIDTHS) {
  const drawer = width < DRAWER_BELOW;
  test.describe(`the page bar at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test("hidden at the top, it names the page's group and title once the title has scrolled away, and hides when it is back", async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await open(page, GROUPED.path);
      await expectHidden(page);
      // Not while any of the title is below the header.
      await titleFootAt(page, NEAR);
      await expectHidden(page);
      // Once the whole title has gone up under the header.
      await titleFootAt(page, -NEAR);
      await expectShown(page);
      // The page header's eyebrow and title, the group in capitals, muted.
      await expect(group(page)).toHaveText(GROUPED.group);
      await expect(group(page)).toHaveText((await page.locator('main article header .qm-eyebrow').textContent())!);
      await expect(group(page)).toHaveCSS('text-transform', 'uppercase');
      await expect(bar(page).locator('.qm-page-bar__sep')).toHaveText('›');
      await expect(barTitle(page)).toHaveText(GROUPED.title);
      await expect(barTitle(page)).toHaveText((await title(page).textContent())!);
      // On one line: the title after the group, level with it.
      const [g, t] = [(await group(page).boundingBox())!, (await barTitle(page).boundingBox())!];
      expect(t.x).toBeGreaterThan(g.x + g.width);
      expect(t.y).toBeLessThan(g.y + g.height);
      expect(g.y).toBeLessThan(t.y + t.height);
      // It repeats the page header, so it is out of the accessibility tree,
      // and it holds nothing to click or focus.
      await expect(bar(page)).toHaveAttribute('aria-hidden', 'true');
      await expect(bar(page).locator('a, button, input, select, textarea, [tabindex]')).toHaveCount(0);
      // Further down it stays; back to the title, it hides.
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await expectShown(page);
      await titleFootAt(page, NEAR);
      await expectHidden(page);
      await page.evaluate(() => window.scrollTo(0, 0));
      await expectHidden(page);
      expect(errors).toEqual([]);
    });

    test('it sits under the header, one line high, over the reading column only', async ({ page }) => {
      await open(page, GROUPED.path);
      await titleFootAt(page, -NEAR);
      await expectShown(page);
      const box = (await bar(page).boundingBox())!;
      const header = (await page.getByRole('banner').boundingBox())!;
      // Directly under the header: its top under the header's 1px rule.
      expect(box.y).toBeGreaterThanOrEqual(header.height - 1);
      expect(box.y).toBeLessThanOrEqual(header.height);
      expect(box.height).toBeCloseTo(BAR, 0);
      if (drawer) {
        // The text is the page's one column: the bar runs the window's width.
        const client = await page.evaluate(() => document.documentElement.clientWidth);
        expect(box.x).toBe(0);
        expect(box.width).toBeCloseTo(client, 0);
        // Its words start where the text does.
        const text = (await page.locator('main article').boundingBox())!;
        expect((await group(page).boundingBox())!.x).toBeCloseTo(text.x, 0);
      } else {
        // As wide as the text, clear of the rail and the outline.
        const text = (await page.locator('main article').boundingBox())!;
        expect(box.x).toBeCloseTo(text.x, 0);
        expect(box.width).toBeCloseTo(text.width, 0);
        const nav = (await rail(page).boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(nav.x + nav.width);
        if (width >= OUTLINE_FROM) {
          expect(box.x + box.width).toBeLessThanOrEqual((await outline(page).boundingBox())!.x);
        }
      }
      // No header button is covered.
      const buttons = await page.getByRole('banner').getByRole('button').all();
      expect(buttons.length).toBeGreaterThanOrEqual(drawer ? 3 : 2);
      for (const button of buttons) {
        const b = (await button.boundingBox())!;
        expect(b.y + b.height).toBeLessThanOrEqual(box.y);
        const onTop = await page.evaluate(
          ([x, y]) => !!document.elementFromPoint(x, y)?.closest('.qm-header'),
          [b.x + b.width / 2, b.y + b.height / 2],
        );
        expect(onTop).toBe(true);
      }
      // In the header's background, with a rule below like the header's.
      await expect(bar(page)).toHaveCSS('background-color', HEADER_BG.light);
      await expect(bar(page)).toHaveCSS('border-bottom-color', RULE.light);
      await expect(bar(page)).toHaveCSS('border-bottom-width', '1px');
      await expect(group(page)).toHaveCSS('color', MUTED.light);
      await expect(barTitle(page)).toHaveCSS('color', FG.light);
    });

    test('showing and hiding it moves nothing in the page', async ({ page }) => {
      await open(page, GROUPED.path);
      const where = async () => ({
        article: await topInPage(page.locator('main article')),
        heading: await topInPage(page.locator('main h2').first()),
        pager: await topInPage(page.getByRole('navigation', { name: 'Previous and next pages' })),
        height: await page.evaluate(() => document.documentElement.scrollHeight),
      });
      const before = await where();
      await titleFootAt(page, -NEAR);
      await expectShown(page);
      expect(await where()).toEqual(before);
      await page.evaluate(() => window.scrollTo(0, 0));
      await expectHidden(page);
      expect(await where()).toEqual(before);
    });

    test('a heading reached by its link stops below the bar, not under it', async ({ page }) => {
      const errors = watchErrors(page);
      await open(page, HEADINGS);
      const headings = page.locator('main h2');
      const id = (await headings.nth(3).getAttribute('id'))!;
      // A page opened at a heading's address, in a new page load.
      await page.goto('about:blank');
      await open(page, `${HEADINGS}#${id}`);
      await expectBelowBar(page, page.locator(`[id="${id}"]`));
      // A heading's own # link, followed from the top of the page.
      await page.evaluate(() => window.scrollTo(0, 0));
      await expectHidden(page);
      const other = headings.nth(2);
      await other.hover();
      await other.getByRole('link', { name: 'Link to this section' }).click();
      await expect(page).toHaveURL(new RegExp(`#${await other.getAttribute('id')}$`));
      await expectBelowBar(page, other);
      expect(errors).toEqual([]);
    });

    test('a labelled callout reached by its link stops below the bar too', async ({ page }) => {
      await open(page, '/callouts/#rule-no-ai');
      await expectShown(page);
      const box = (await bar(page).boundingBox())!;
      // At the bar's foot, to within the page's scroll, a whole number of
      // pixels, from a callout whose top need not be.
      await expect
        .poll(async () => (await page.locator('[id="rule-no-ai"]').boundingBox())!.y)
        .toBeGreaterThanOrEqual(box.y + box.height - 1);
    });

    test('a link in the text that takes focus is not left under the bar', async ({ page }) => {
      await open(page, GROUPED.path);
      // A link on one line, well below the title, put just under the
      // header's foot, where the bar covers it.
      const index = await textLinks(page).evaluateAll((links) => {
        const foot = document.querySelector('main article header h1')!.getBoundingClientRect().bottom;
        return links.findIndex((a) => a.getClientRects().length === 1 && a.getBoundingClientRect().top > foot + 200);
      });
      expect(index).toBeGreaterThanOrEqual(0);
      const link = textLinks(page).nth(index);
      await page.evaluate((y) => window.scrollTo(0, y), Math.round((await topInPage(link)) - HEADER - 4));
      await expectShown(page);
      const box = (await bar(page).boundingBox())!;
      const foot = box.y + box.height;
      const under = (await link.boundingBox())!;
      expect(under.y).toBeGreaterThanOrEqual(box.y);
      expect(under.y + under.height).toBeLessThanOrEqual(foot);
      // Focus scrolls it clear of the bar.
      await link.focus();
      await expect(link).toBeFocused();
      await expect.poll(async () => (await link.boundingBox())!.y).toBeGreaterThanOrEqual(foot - 1);
    });

    if (drawer) {
      test('the open contents drawer covers the bar', async ({ page }) => {
        await open(page, GROUPED.path);
        await titleFootAt(page, -NEAR);
        await expectShown(page);
        const box = (await bar(page).boundingBox())!;
        const at = [box.x + box.width / 2, box.y + box.height / 2];
        const scrolled = () => page.evaluate(() => window.scrollY);
        const place = await scrolled();
        // A reader's click. Playwright's click() first scrolls its target into
        // view, and the header sits inside the page's scroll padding, so that
        // scroll would take the page to its top before the drawer opened.
        const button = (await menuButton(page).boundingBox())!;
        await page.mouse.click(button.x + button.width / 2, button.y + button.height / 2);
        await expect(rail(page)).toBeVisible();
        await expect
          .poll(() => page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('#qm-contents'), at))
          .toBe(true);
        expect(await scrolled()).toBe(place);
        // Escape gives focus back to the menu button, in the header, without
        // moving the page: the bar is still shown over the same place.
        await page.keyboard.press('Escape');
        await expect(rail(page)).toBeHidden();
        await expect(menuButton(page)).toBeFocused();
        expect(await scrolled()).toBe(place);
        await expectShown(page);
      });
    }

    test('on the dark site it is drawn in the dark tokens', async ({ page }) => {
      await open(page, `${DARK_SITE}${GROUPED.path}`);
      await expect(page.locator('html')).toHaveClass(/\bdark\b/);
      await titleFootAt(page, -NEAR);
      await expectShown(page);
      await expect(group(page)).toHaveText(GROUPED.group);
      await expect(barTitle(page)).toHaveText(GROUPED.title);
      await expect(bar(page)).toHaveCSS('background-color', HEADER_BG.dark);
      await expect(bar(page)).toHaveCSS('border-bottom-color', RULE.dark);
      await expect(group(page)).toHaveCSS('color', MUTED.dark);
      await expect(bar(page).locator('.qm-page-bar__sep')).toHaveCSS('color', MUTED.dark);
      await expect(barTitle(page)).toHaveCSS('color', FG.dark);
    });

    test('a page in no group: the bar shows its title alone', async ({ page }) => {
      await open(page, `${MISSPELT_SITE}${UNGROUPED.path}`);
      // No group, so no eyebrow over the title.
      await expect(page.locator('main article header .qm-eyebrow')).toHaveCount(0);
      await expect(title(page)).toHaveText(UNGROUPED.title);
      await expectHidden(page);
      await titleFootAt(page, -NEAR);
      await expectShown(page);
      await expect(group(page)).toHaveCount(0);
      await expect(bar(page).locator('.qm-page-bar__sep')).toHaveCount(0);
      await expect(bar(page)).toHaveText(UNGROUPED.title);
      // Its title starts the line, where the text starts.
      const text = (await page.locator('main article').boundingBox())!;
      expect((await barTitle(page).boundingBox())!.x).toBeCloseTo(text.x, 0);
    });
  });
}

test.describe('the page bar at 1280px', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test('the home page has none, and its headings keep their own scroll margin', async ({ page }) => {
    await open(page, '/');
    await expect(page.locator('main article.qm-doc--home')).toHaveCount(1);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(bar(page)).toHaveCount(0);
    await expect(html(page)).toHaveCSS('scroll-padding-top', `${HEADER}px`);
    await expect(h2(page)).toHaveCSS('scroll-margin-top', `${HEADING_MARGIN}px`);
    await expect(paragraph(page)).toHaveCSS('scroll-margin-top', '0px');
    // A page with the bar adds its height to what is in the text, and leaves
    // the page's scroll padding, which the header's controls fall under, as
    // it is.
    await open(page, GROUPED.path);
    await expect(html(page)).toHaveCSS('scroll-padding-top', `${HEADER}px`);
    await expect(h2(page)).toHaveCSS('scroll-margin-top', `${HEADING_MARGIN + BAR}px`);
    await expect(paragraph(page)).toHaveCSS('scroll-margin-top', `${BAR}px`);
    await expect(page.getByRole('banner').getByRole('button', { name: 'Search' })).toHaveCSS(
      'scroll-margin-top',
      '0px',
    );
  });

  test('moving to another page, the bar names it once its title has scrolled away', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page, GROUPED.path);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expectShown(page);
    await page
      .getByRole('navigation', { name: 'Previous and next pages' })
      .getByRole('link', { name: /^Next/ })
      .click();
    await expect(title(page)).toHaveText('Reviewing on GitHub');
    await expectHidden(page);
    await titleFootAt(page, -NEAR);
    await expectShown(page);
    await expect(group(page)).toHaveText('Reviewing a lecture');
    await expect(barTitle(page)).toHaveText('Reviewing on GitHub');
    // To the home page, which has none.
    await page
      .getByRole('banner')
      .getByRole('link', { name: /Translation Manual/ })
      .click();
    await expect(page.locator('main article.qm-doc--home')).toHaveCount(1);
    await expect(bar(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('with a larger default font the header is taller, and the bar waits for the title to pass under all of it', async ({
    page,
  }) => {
    await open(page, GROUPED.path);
    // A reader whose browser's default font is 20px: --qm-header-h, 3.5rem,
    // is then 70px, not 56.
    await page.addStyleTag({ content: 'html { font-size: 125% !important; }' });
    const banner = page.getByRole('banner');
    await expect.poll(() => banner.evaluate((h) => h.getBoundingClientRect().bottom)).toBeGreaterThan(HEADER + NEAR);
    const foot = await banner.evaluate((h) => h.getBoundingClientRect().bottom);
    const titleFoot = () => title(page).evaluate((h) => h.getBoundingClientRect().bottom + window.scrollY);
    // The title's foot just below the header's foot: in view, so no bar.
    await page.evaluate((y) => window.scrollTo(0, y), Math.round((await titleFoot()) - foot - NEAR));
    await expectHidden(page);
    // Its foot under the header, though lower than 56px: the bar shows.
    await page.evaluate((y) => window.scrollTo(0, y), Math.round((await titleFoot()) - foot + 4));
    expect(await title(page).evaluate((h) => h.getBoundingClientRect().bottom)).toBeGreaterThan(HEADER);
    await expectShown(page);
  });

  test('under reduced motion it shows and hides at once; otherwise it fades, briefly', async ({ page }) => {
    await open(page, GROUPED.path);
    await titleFootAt(page, -NEAR);
    await expectShown(page);
    const durations = () =>
      bar(page).evaluate((el) =>
        getComputedStyle(el)
          .transitionDuration.split(',')
          .map((d) => parseFloat(d)),
      );
    const fade = await durations();
    expect(Math.max(...fade)).toBeGreaterThan(0);
    expect(Math.max(...fade)).toBeLessThanOrEqual(0.2);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(Math.max(...(await durations()))).toBe(0);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expectHidden(page);
    expect(Math.max(...(await durations()))).toBe(0);
  });

  test('it is not printed', async ({ page }) => {
    await open(page, GROUPED.path);
    await titleFootAt(page, -NEAR);
    await expectShown(page);
    await page.emulateMedia({ media: 'print' });
    await expect(bar(page)).toBeHidden();
    await expect(bar(page)).toHaveCSS('display', 'none');
  });
});

for (const width of [390, 1280]) {
  test(`without scripts at ${width}px nothing shows, and a heading stops under the header as before`, async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto(`${SITE}${GROUPED.path}`);
    await page.getByRole('contentinfo').scrollIntoViewIfNeeded();
    await expect(bar(page)).toHaveCount(1);
    await expect(bar(page)).toBeHidden();
    await expect(bar(page)).toHaveCSS('display', 'none');
    await expect(html(page)).toHaveCSS('scroll-padding-top', `${HEADER}px`);
    await expect(h2(page)).toHaveCSS('scroll-margin-top', `${HEADING_MARGIN}px`);
    await expect(paragraph(page)).toHaveCSS('scroll-margin-top', '0px');
    // A page opened at a heading: it stops its own margin below the header.
    await page.goto(`${SITE}${HEADINGS}`);
    const id = (await page.locator('main h2').nth(3).getAttribute('id'))!;
    await page.goto('about:blank');
    await page.goto(`${SITE}${HEADINGS}#${id}`);
    const heading = page.locator(`[id="${id}"]`);
    await expect.poll(async () => (await heading.boundingBox())!.y).toBeGreaterThanOrEqual(HEADER);
    expect((await heading.boundingBox())!.y).toBeLessThan(HEADER + HEADING_MARGIN + SLACK);
    await ctx.close();
  });
}
