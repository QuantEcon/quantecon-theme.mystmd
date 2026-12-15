import { test, expect, type Locator, type Page, type Request } from '@playwright/test';
import { hydrated, watchErrors } from './hydrated';
import { CONTENTS, DARK_SITE, ORDER, PAGES, SITE } from './sites';

/**
 * The page shell (app/components/Shell.tsx): the header, the contents rail
 * (a drawer below 900px), the on-page outline (1200px and up), the
 * previous and next links, the footer and the skip link, at a phone's,
 * a tablet's and a desktop's width.
 */

const WIDTHS = [390, 768, 1280];
/** Below this width the rail is a drawer. */
const DRAWER_BELOW = 900;
/** From this width the outline is shown. */
const OUTLINE_FROM = 1200;
/**
 * Below this width the header's manual icon is smaller, and the footer's
 * MyST credit goes on a line of its own (its credits are under its text from
 * FOOTER_STACKS_BELOW, further down).
 */
const SMALL_BELOW = 600;
/** The manual icon's size, in px, from SMALL_BELOW and below it (styles/shell.css). */
const ICON = { full: 24, small: 20 };

/**
 * The four colours of QuantEcon's mark, left to right: red, yellow, green
 * and blue, as QuantEcon/website's logo has them (packages/common/logo.ts).
 */
const BRAND = ['rgb(210, 86, 100)', 'rgb(255, 200, 54)', 'rgb(109, 174, 92)', 'rgb(22, 101, 173)'];
/** --qm-muted, --qm-fg and --qm-accent in each mode (styles/tokens.css). */
const MUTED = { light: 'rgb(85, 97, 111)', dark: 'rgb(155, 168, 181)' };
const FG = { light: 'rgb(22, 32, 42)', dark: 'rgb(227, 233, 239)' };
const ACCENT = { light: 'rgb(0, 114, 188)', dark: 'rgb(93, 171, 222)' };

/**
 * The header's manual icon (app/icon.ts): an SVG of stroked paths with no
 * rect, so not QuantEcon's bars. Returns the colours its paths are drawn
 * in, each once: their strokes, and any fill that is not `none`.
 */
async function iconColours(svg: Locator) {
  await expect(svg.locator('rect')).toHaveCount(0);
  await expect(svg.locator('path')).toHaveCount(2);
  return svg.locator('path').evaluateAll((ps) => [
    ...new Set(
      ps.flatMap((p) => {
        const style = getComputedStyle(p);
        return [style.stroke, ...(style.fill === 'none' ? [] : [style.fill])];
      }),
    ),
  ]);
}

/** The fills a mark's sixteen bars are drawn in, each once, left to right. */
async function barFills(svg: Locator) {
  const bars = svg.locator('rect');
  await expect(bars).toHaveCount(16);
  return bars.evaluateAll((rs) => [...new Set(rs.map((r) => getComputedStyle(r).fill))]);
}

/** The fills of a logo's wordmark, each once. */
const wordmarkFills = (svg: Locator) =>
  svg.locator('path').evaluateAll((ps) => [...new Set(ps.map((p) => getComputedStyle(p).fill))]);

/** The footer's credit, "A theme by" and QuantEcon's logo: a link to quantecon.org, by its accessible name. */
const credit = (page: Page) =>
  page.getByRole('contentinfo').getByRole('link', { name: 'A theme by QuantEcon (opens in a new tab)', exact: true });
/** MyST's credit after it, "Made with MyST", by its accessible name. */
const madeWithMyst = (page: Page) =>
  page.getByRole('contentinfo').getByRole('link', { name: 'Made with MyST (opens in a new tab)', exact: true });
/** Below this width the footer's credits go under its text (styles/shell.css). */
const FOOTER_STACKS_BELOW = 720;

/**
 * Opens a page and waits for React to hydrate it (tests/e2e/hydrated.ts), so
 * its handlers are attached and any hydration error has been reported.
 */
async function open(page: Page, path: string) {
  await page.goto(path);
  await hydrated(page);
}

/** A link's path, with the trailing slash the fixture's page paths have. */
function pathOf(href: string | null) {
  const path = new URL(href ?? '', SITE).pathname;
  return path.endsWith('/') ? path : `${path}/`;
}

// `includeHidden`, so that a hidden rail, outline or menu button is found
// and checked as hidden, rather than not found.
const rail = (page: Page) => page.getByRole('navigation', { name: 'Manual contents', includeHidden: true });
const menuButton = (page: Page) =>
  page.getByRole('banner').getByRole('button', { name: 'Contents', includeHidden: true });
const outline = (page: Page) => page.getByRole('navigation', { name: 'On this page', includeHidden: true });
const pager = (page: Page) => page.getByRole('navigation', { name: 'Previous and next pages' });

/** The text of a toc `url:` entry's link in the rail, which opens in a new tab. */
const NEW_TAB = ' (opens in a new tab)';

/**
 * The rail lists every toc group, page and link, in order, with `current`
 * marked.
 */
async function expectContents(page: Page, current: string) {
  const nav = rail(page);
  const lists = nav.getByRole('list');
  await expect(lists).toHaveCount(CONTENTS.length);
  for (const [i, group] of CONTENTS.entries()) {
    // Each group's entries are a list named by the group's title, which is
    // shown as an uppercase heading; the index's list has no title.
    const list = group.group ? nav.getByRole('list', { name: group.group, exact: true }) : lists.nth(i);
    await expect(list).toBeVisible();
    await expect(list.getByRole('link')).toHaveText(group.pages.map((p) => ('url' in p ? p.name + NEW_TAB : p.name)));
    const hrefs = await list.getByRole('link').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    // A page by its path, a link out of the site by its URL as written.
    expect(hrefs.map((href, j) => ('url' in group.pages[j] ? href : pathOf(href)))).toEqual(
      group.pages.map((p) => ('url' in p ? p.url : p.path)),
    );
    if (group.group) {
      const title = nav.getByText(group.group, { exact: true });
      await expect(title).toBeVisible();
      await expect(title).toHaveCSS('text-transform', 'uppercase');
    }
  }
  const marked = nav.locator('[aria-current="page"]');
  await expect(marked).toHaveCount(1);
  await expect(marked).toHaveText(ORDER.find((p) => p.path === current)!.name);
}

for (const width of WIDTHS) {
  const drawer = width < DRAWER_BELOW;
  test.describe(`the shell at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test("the header: the manual's name, search, the colour toggle and the menu button", async ({ page }) => {
      const errors = watchErrors(page);
      await open(page, '/review-round/');
      const header = page.getByRole('banner');
      const brand = header.getByRole('link', { name: /Translation Manual/ });
      await expect(brand).toBeVisible();
      expect(pathOf(await brand.getAttribute('href'))).toBe('/');
      const name = brand.locator('.qm-brand__name');
      await expect(name).toHaveText('Translation Manual');
      // Not cut short by the buttons beside it.
      expect(await name.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      // "QuantEcon" before the name; on a phone it is not shown, but the
      // link keeps it in its name.
      await expect(brand).toHaveAccessibleName('QuantEcon Translation Manual');
      const org = brand.locator('.qm-brand__org');
      if (width < 480) expect((await org.boundingBox())!.width).toBeLessThanOrEqual(1);
      else await expect(org).toBeVisible();
      // The manual icon before the words, in one colour, the accent, and
      // hidden from assistive technology, as the words name the manual. It
      // is square: 24px, about the height of QuantEcon's bars before it,
      // and smaller on a phone.
      const mark = brand.locator('svg.qm-brand__mark');
      await expect(mark).toBeVisible();
      await expect(mark).toHaveAttribute('aria-hidden', 'true');
      await expect(mark).toHaveAttribute('focusable', 'false');
      expect(await iconColours(mark)).toEqual([ACCENT.light]);
      await expect(mark).toHaveCSS('color', ACCENT.light);
      const markBox = (await mark.boundingBox())!;
      const size = width < SMALL_BELOW ? ICON.small : ICON.full;
      expect([markBox.width, markBox.height]).toEqual([size, size]);
      expect(markBox.x + markBox.width).toBeLessThan((await brand.locator('.qm-brand__text').boundingBox())!.x);
      await expect(header.getByRole('button', { name: 'Search' })).toBeVisible();
      await expect(header.getByRole('button', { name: 'Colour theme: Light' })).toBeVisible();
      if (drawer) await expect(menuButton(page)).toBeVisible();
      else await expect(menuButton(page)).toBeHidden();
      // The header stays at the top as the page scrolls.
      await page.mouse.wheel(0, 1500);
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
      expect((await header.boundingBox())!.y).toBe(0);
      expect(errors).toEqual([]);
    });

    test('the contents rail lists every toc group and page, with the current page marked', async ({ page }) => {
      await open(page, '/review-round/');
      if (drawer) await menuButton(page).click();
      await expectContents(page, '/review-round/');
    });

    if (drawer) {
      test('the rail is a drawer: the menu button opens it and Escape closes it', async ({ page }) => {
        const errors = watchErrors(page);
        await open(page, '/review-round/');
        const nav = rail(page);
        const menu = menuButton(page);
        await expect(nav).toBeHidden();
        await expect(menu).toHaveAttribute('aria-expanded', 'false');
        await expect(menu).toHaveAttribute('aria-controls', (await nav.getAttribute('id'))!);

        await menu.click();
        await expect(nav).toBeVisible();
        await expect(menu).toHaveAttribute('aria-expanded', 'true');
        // Under the header, down to the foot of the window, the full width.
        const box = (await nav.boundingBox())!;
        const header = (await page.getByRole('banner').boundingBox())!;
        expect(box.y).toBeGreaterThanOrEqual(header.height - 1);
        expect(box.y + box.height).toBe(900);
        expect(box.width).toBe(width);
        // The page behind neither scrolls nor takes focus.
        await expect(page.locator('body')).toHaveCSS('overflow-y', 'hidden');
        await expect(page.locator('main')).toHaveAttribute('inert', '');

        await nav.getByRole('link', { name: 'Vocabulary' }).focus();
        await page.keyboard.press('Escape');
        await expect(nav).toBeHidden();
        await expect(menu).toBeFocused();
        await expect(menu).toHaveAttribute('aria-expanded', 'false');
        await expect(page.locator('body')).not.toHaveCSS('overflow-y', 'hidden');
        await expect(page.locator('main')).not.toHaveAttribute('inert');
        expect(errors).toEqual([]);
      });

      test('Escape in the search dialog over the drawer closes only the dialog', async ({ page }) => {
        const errors = watchErrors(page);
        await open(page, '/review-round/');
        const nav = rail(page);
        const menu = menuButton(page);
        await menu.click();
        await expect(nav).toBeVisible();
        const search = page.getByRole('banner').getByRole('button', { name: 'Search' });
        await search.click();
        const dialog = page.getByRole('dialog');
        await expect(dialog.getByRole('searchbox')).toBeFocused();

        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(nav).toBeVisible();
        await expect(menu).toHaveAttribute('aria-expanded', 'true');
        await expect(search).toBeFocused();

        // The next Escape closes the drawer.
        await page.keyboard.press('Escape');
        await expect(nav).toBeHidden();
        await expect(menu).toBeFocused();
        expect(errors).toEqual([]);
      });

      test('following a link in the drawer closes it', async ({ page }) => {
        const errors = watchErrors(page);
        await open(page, '/review-round/');
        await menuButton(page).click();
        await rail(page).getByRole('link', { name: 'Vocabulary' }).click();
        await expect(page).toHaveURL(/\/vocabulary\/?$/);
        await expect(page.locator('h1')).toHaveText('Vocabulary');
        await expect(rail(page)).toBeHidden();
        await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'false');
        await expect(page.locator('body')).not.toHaveCSS('overflow-y', 'hidden');
        expect(errors).toEqual([]);
      });
    } else {
      test('the rail beside the text is the same on every page, with that page marked', async ({ page }) => {
        for (const path of PAGES) {
          await open(page, path);
          await expect(rail(page)).toBeVisible();
          await expectContents(page, path);
        }
      });
    }

    if (width >= OUTLINE_FROM) {
      test("the outline lists the page's h2s and marks the one the reader is at", async ({ page }) => {
        await open(page, '/reviewing-on-github/');
        const nav = outline(page);
        await expect(nav).toBeVisible();
        const headings = page.locator('main h2');
        const titles = await headings.locator('.heading-text').allTextContents();
        expect(titles.length).toBeGreaterThanOrEqual(4);
        await expect(nav.getByRole('link')).toHaveText(titles);
        const ids = await headings.evaluateAll((hs) => hs.map((h) => `#${h.id}`));
        expect(await nav.getByRole('link').evaluateAll((as) => as.map((a) => a.getAttribute('href')))).toEqual(ids);

        for (const i of [3, 1]) {
          await headings.nth(i).evaluate((h) => h.scrollIntoView());
          await expect(nav.getByRole('link', { name: titles[i], exact: true })).toHaveAttribute(
            'aria-current',
            'location',
          );
          await expect(nav.locator('[aria-current]')).toHaveCount(1);
        }
        await expect(nav.getByRole('link', { name: titles[1], exact: true })).toHaveCSS(
          'color',
          'rgb(0, 73, 121)',
        );
      });

      test("the outline's band is set in pixels from the window's height, and again on resize", async ({ page }) => {
        // The spec resolves a percentage rootMargin against the window's
        // width, Chromium against its height: record what the outline asks for.
        await page.addInitScript(() => {
          const Native = window.IntersectionObserver;
          (window as any).__margins = [];
          window.IntersectionObserver = class extends Native {
            constructor(cb: IntersectionObserverCallback, opts?: IntersectionObserverInit) {
              (window as any).__margins.push(opts?.rootMargin);
              super(cb, opts);
            }
          } as typeof IntersectionObserver;
        });
        await page.setViewportSize({ width: 1440, height: 900 });
        await open(page, '/reviewing-on-github/');
        const margins = () => page.evaluate(() => (window as any).__margins as string[]);
        await expect.poll(async () => (await margins()).at(-1)).toBe('-56px 0px -540px 0px');
        const headings = page.locator('main h2');
        const titles = await headings.locator('.heading-text').allTextContents();
        await headings.nth(2).evaluate((h) => h.scrollIntoView());
        await expect(outline(page).getByRole('link', { name: titles[2], exact: true })).toHaveAttribute(
          'aria-current',
          'location',
        );
        await page.setViewportSize({ width: 1440, height: 600 });
        await expect.poll(async () => (await margins()).at(-1)).toBe('-56px 0px -360px 0px');
        await headings.nth(3).evaluate((h) => h.scrollIntoView());
        await expect(outline(page).getByRole('link', { name: titles[3], exact: true })).toHaveAttribute(
          'aria-current',
          'location',
        );
      });

      test('an outline entry takes the reader to its heading, clear of the header and the page bar', async ({
        page,
      }) => {
        await open(page, '/reviewing-on-github/');
        const heading = page.locator('main h2').nth(4);
        const id = await heading.getAttribute('id');
        await outline(page).locator(`a[href="#${id}"]`).click();
        await expect(page).toHaveURL(new RegExp(`#${id}$`));
        // The page's title has gone, so the page bar shows under the header
        // (tests/e2e/page-bar.spec.ts); the heading stops below both.
        const bar = page.locator('.qm-page-bar');
        await expect(bar).toBeVisible();
        const box = (await bar.boundingBox())!;
        const foot = box.y + box.height;
        expect(foot).toBeGreaterThan((await page.getByRole('banner').boundingBox())!.height);
        await expect.poll(async () => (await heading.boundingBox())!.y).toBeGreaterThanOrEqual(foot);
        expect((await heading.boundingBox())!.y).toBeLessThan(foot + 40);
      });

      test('an outline taller than the window scrolls within it', async ({ page }) => {
        await page.setViewportSize({ width, height: 320 });
        await open(page, '/reviewing-on-github/');
        const nav = outline(page);
        const box = (await nav.boundingBox())!;
        // As high as the window less the header's 3.5rem; the header's 1px
        // border puts the outline 1px lower until it sticks.
        expect(box.y + box.height).toBeLessThanOrEqual(321);
        // Its last entry comes into view by scrolling the outline, not the page.
        const last = nav.getByRole('link').last();
        expect((await last.boundingBox())!.y).toBeGreaterThan(320);
        await nav.evaluate((el) => el.scrollTo(0, el.scrollHeight));
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
        const end = (await last.boundingBox())!;
        expect(end.y + end.height).toBeLessThanOrEqual(320);
      });

      test("the rail and the outline keep their scrollbar's space", async ({ page }) => {
        // So their text does not move when the scrollbar, drawn only while
        // the pointer is over the panel or focus is in it, appears.
        await open(page, '/reviewing-on-github/');
        await expect(rail(page)).toHaveCSS('scrollbar-gutter', 'stable');
        await expect(outline(page)).toHaveCSS('scrollbar-gutter', 'stable');
      });

      test('a page without two h2s has no outline', async ({ page }) => {
        // A missing page has no h2s; its shell has the rail beside it.
        const response = await page.goto('/no-such-page/');
        expect(response?.status()).toBe(404);
        await hydrated(page);
        await expect(rail(page)).toBeVisible();
        await expect(outline(page)).toHaveCount(0);
      });
    } else {
      test('the outline is not shown', async ({ page }) => {
        await open(page, '/reviewing-on-github/');
        await expect(outline(page)).toBeHidden();
      });
    }

    test('the previous and next links follow the contents', async ({ page }) => {
      for (const [i, path] of PAGES.entries()) {
        await open(page, path);
        const nav = pager(page);
        const prev = nav.getByRole('link', { name: /^Previous/ });
        const next = nav.getByRole('link', { name: /^Next/ });
        if (i === 0) await expect(prev).toHaveCount(0);
        else {
          await expect(prev).toHaveText(`Previous${ORDER[i - 1].name}`);
          expect(pathOf(await prev.getAttribute('href'))).toBe(ORDER[i - 1].path);
        }
        if (i === PAGES.length - 1) await expect(next).toHaveCount(0);
        else {
          await expect(next).toHaveText(`Next${ORDER[i + 1].name}`);
          expect(pathOf(await next.getAttribute('href'))).toBe(ORDER[i + 1].path);
        }
        if (i > 0 && i < PAGES.length - 1) {
          // Side by side, or stacked on a phone.
          const [p, n] = [(await prev.boundingBox())!, (await next.boundingBox())!];
          if (width < 600) expect(n.y).toBeGreaterThan(p.y);
          else expect(n.y).toBe(p.y);
        }
      }
      // From the last page, the previous link leads to the page before it.
      const before = ORDER[ORDER.length - 2];
      await pager(page).getByRole('link', { name: /^Previous/ }).click();
      await expect.poll(() => pathOf(page.url())).toBe(before.path);
      await expect(page.locator('h1')).toHaveText(before.name);
    });

    test('the skip link comes first and moves focus to the main content', async ({ page }) => {
      await open(page, '/review-round/');
      await page.keyboard.press('Tab');
      const skip = page.getByRole('link', { name: 'Skip to content' });
      await expect(skip).toBeFocused();
      // On screen while it has focus.
      const box = (await skip.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      await page.keyboard.press('Enter');
      await expect(page.locator('main')).toBeFocused();
      await expect(page.locator('main')).toHaveAttribute('id', 'main');
    });

    test("the footer shows the site's footer part", async ({ page }) => {
      await open(page, '/review-round/');
      const footer = page.getByRole('contentinfo');
      await expect(footer).toBeVisible();
      await expect(footer).toContainText(
        /QuantEcon Translation Manual\. In development: pages change as the process settles\. See What.s changed\./,
      );
      await expect(footer).toContainText('Maintained by @mmcky for QuantEcon.');
      expect(pathOf(await footer.getByRole('link', { name: /What.s changed/ }).getAttribute('href'))).toBe('/changes/');
      await expect(footer.getByRole('link', { name: '@mmcky' })).toHaveAttribute('href', 'https://github.com/mmcky');
    });

    test("the footer's credits, A theme by QuantEcon and Made with MyST, link out in a new tab", async ({
      page,
    }) => {
      await open(page, '/review-round/');
      const link = credit(page);
      await expect(link).toHaveAttribute('href', 'https://quantecon.org');
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noreferrer');
      // "A theme by" and the whole logo, 22px tall: the mark's bars in the
      // brand's colours, the words and the wordmark in the footer's muted
      // text colour, darker under the pointer. The rest of the name is not
      // shown. The link is a pointer target of 24px or more (WCAG 2.5.8).
      const words = link.locator('.qm-footer__credit-words');
      await expect(words).toHaveText('A theme by');
      await expect(words).toHaveCSS('color', MUTED.light);
      const svg = link.locator('svg');
      await expect(svg).toBeVisible();
      await expect(svg).toHaveAttribute('aria-hidden', 'true');
      expect((await svg.boundingBox())!.height).toBe(22);
      expect(await barFills(svg)).toEqual(BRAND);
      expect(await wordmarkFills(svg)).toEqual([MUTED.light]);
      expect((await link.locator('.qm-visually-hidden').boundingBox())!.width).toBeLessThanOrEqual(1);
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(24);
      await link.hover();
      await expect.poll(() => wordmarkFills(svg)).toEqual([FG.light]);
      await expect(words).toHaveCSS('color', FG.light);
      // Then MyST's credit: plain text after a middot, a link to MyST's page
      // for it in a new tab, the words' muted colour and size with no
      // underline, the text colour and an underline under the pointer, no
      // logo, 24px or more tall.
      const made = madeWithMyst(page);
      await expect(made).toHaveAttribute('href', 'https://mystmd.org/made-with-myst');
      await expect(made).toHaveAttribute('target', '_blank');
      await expect(made).toHaveAttribute('rel', 'noreferrer');
      await expect(made.locator('svg, img')).toHaveCount(0);
      await expect(page.locator('.qm-footer__sep')).toHaveAttribute('aria-hidden', 'true');
      await expect(page.locator('.qm-footer__sep')).toHaveText('·');
      await page.mouse.move(0, 0);
      await expect(made).toHaveCSS('color', MUTED.light);
      await expect(made).toHaveCSS('text-decoration-line', 'none');
      await expect(made).toHaveCSS('font-size', await words.evaluate((el) => getComputedStyle(el).fontSize));
      await made.hover();
      await expect(made).toHaveCSS('color', FG.light);
      await expect(made).toHaveCSS('text-decoration-line', 'underline');
      expect((await made.boundingBox())!.height).toBeGreaterThanOrEqual(24);
      expect((await made.locator('.sr-only').boundingBox())?.width ?? 0).toBeLessThanOrEqual(1);
      // The manual's own text leads, on the left. The credits are at the
      // right, the words' top edge level with the text's first line (the
      // same font and line height, so the same baseline), MyST's at the
      // right edge and level with QuantEcon's; on a phone they are under the
      // text, at its left edge, MyST's on a line of its own.
      const inner = page.locator('.qm-footer__inner');
      const padding = await inner.evaluate((el) => parseFloat(getComputedStyle(el).paddingRight));
      const [box, myst, text, w, frame] = [
        (await link.boundingBox())!,
        (await made.boundingBox())!,
        (await page.locator('.qm-footer__text').boundingBox())!,
        (await words.boundingBox())!,
        (await inner.boundingBox())!,
      ];
      if (width < SMALL_BELOW) {
        expect(box.y).toBeGreaterThanOrEqual(text.y + text.height);
        expect(box.x).toBeCloseTo(text.x, 0);
        expect(myst.y).toBeGreaterThanOrEqual(box.y + box.height - 1);
        expect(myst.x).toBeCloseTo(text.x, 0);
        await expect(page.locator('.qm-footer__sep')).toBeHidden();
      } else {
        expect(width).toBeGreaterThanOrEqual(FOOTER_STACKS_BELOW);
        expect(box.x).toBeGreaterThanOrEqual(text.x + text.width);
        expect(myst.x).toBeGreaterThan(box.x + box.width);
        expect(myst.x + myst.width).toBeCloseTo(frame.x + frame.width - padding, 0);
        expect(Math.abs(myst.y + myst.height / 2 - (box.y + box.height / 2))).toBeLessThan(1);
        expect(w.y).toBeCloseTo(text.y, 0);
        await expect(page.locator('.qm-footer__sep')).toBeVisible();
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  });
}

// Between 600 and 720px the credits would leave the manual's own text a
// narrow column, so they go under it there, on one line with the middot.
test("at 660px the footer's credits go under its text, on one line", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 660, height: 900 } });
  const page = await ctx.newPage();
  await open(page, '/review-round/');
  await page.evaluate(() => document.fonts.ready);
  const [box, myst, text] = [
    (await credit(page).boundingBox())!,
    (await madeWithMyst(page).boundingBox())!,
    (await page.locator('.qm-footer__text').boundingBox())!,
  ];
  expect(box.y).toBeGreaterThanOrEqual(text.y + text.height);
  expect(box.x).toBeCloseTo(text.x, 0);
  expect(myst.x).toBeGreaterThan(box.x + box.width);
  expect(Math.abs(myst.y + myst.height / 2 - (box.y + box.height / 2))).toBeLessThan(1);
  await expect(page.locator('.qm-footer__sep')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await ctx.close();
});

test('a toc url is a link out of the site in the rail, opening in a new tab, which the pager skips', async ({
  page,
}) => {
  await open(page, '/review-round/');
  const link = rail(page).getByRole('link', { name: `Reading a review pull request${NEW_TAB}`, exact: true });
  await expect(link).toHaveAttribute('href', 'https://quantecon.github.io/project-translation/reading-a-pr.html');
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', 'noreferrer');
  // Marked with an arrow; the words about the new tab are not shown.
  await expect(link.locator('svg')).toBeVisible();
  const hint = link.locator('.qm-visually-hidden');
  await expect(hint).toHaveText(NEW_TAB);
  expect((await hint.boundingBox())!.width).toBeLessThanOrEqual(1);
  await expect(pager(page).getByRole('link', { name: /^Next/ })).toHaveText('NextReviewing on GitHub');
});

test.describe('the page header and headings', () => {
  test("a page's eyebrow is its toc group, its lede the frontmatter subtitle", async ({ page }) => {
    await open(page, '/review-round/');
    const header = page.locator('main article header');
    await expect(header.locator('.qm-eyebrow')).toHaveText('Reviewing a lecture');
    await expect(header.locator('.qm-eyebrow')).toHaveCSS('text-transform', 'uppercase');
    await expect(header.locator('h1')).toHaveText('How a review round works');
    await expect(header.locator('.qm-lede')).toHaveText(/^During the initial translation of an edition/);
    // The index is in no group, so it has no eyebrow.
    await open(page, '/');
    await expect(page.locator('main article header .qm-eyebrow')).toHaveCount(0);
  });

  // At 1280px the grid leaves the column less than 70 characters; from
  // about 1380px the measure is what limits it.
  test('the text column is about 70 characters wide', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, '/review-round/');
    const { width, ch } = await page.locator('main article').evaluate((el) => {
      const probe = document.createElement('span');
      probe.style.cssText = 'position:absolute;visibility:hidden;width:70ch';
      el.append(probe);
      const out = { width: el.getBoundingClientRect().width, ch: probe.getBoundingClientRect().width };
      probe.remove();
      return out;
    });
    expect(width).toBeCloseTo(ch, 0);
  });

  test('h2 and h3 headings have a # link to themselves, shown on hover', async ({ page }) => {
    await open(page, '/how-it-works/');
    for (const level of ['h2', 'h3']) {
      const heading = page.locator(`main ${level}`).first();
      const anchor = heading.getByRole('link', { name: 'Link to this section' });
      await expect(anchor).toHaveText('#');
      await expect(anchor).toHaveAttribute('href', `#${await heading.getAttribute('id')}`);
      await expect(anchor).toHaveCSS('opacity', '0');
      await heading.hover();
      await expect(anchor).toHaveCSS('opacity', '1');
    }
  });
});

test("in dark mode the manual icon is the dark accent, the credit's logo keeps the brand's colours, and the wordmark is the dark muted grey", async ({
  page,
}) => {
  await open(page, `${DARK_SITE}/review-round/`);
  expect(await iconColours(page.getByRole('banner').locator('svg.qm-brand__mark'))).toEqual([ACCENT.dark]);
  const svg = credit(page).locator('svg');
  expect(await barFills(svg)).toEqual(BRAND);
  expect(await wordmarkFills(svg)).toEqual([MUTED.dark]);
  await expect(madeWithMyst(page)).toHaveCSS('color', MUTED.dark);
  await credit(page).hover();
  await expect.poll(() => wordmarkFills(svg)).toEqual([FG.dark]);
  await madeWithMyst(page).hover();
  await expect(madeWithMyst(page)).toHaveCSS('color', FG.dark);
});

// The narrowest phone, and the width from which the manual icon is full
// size and "QuantEcon" and the buttons' words are all shown.
for (const width of [360, 600]) {
  test.describe(`at ${width}px`, () => {
    test.use({ viewport: { width, height: 800 } });

    test("the header has room for the manual icon and the manual's whole name", async ({ page }) => {
      await open(page, '/review-round/');
      await page.evaluate(() => document.fonts.ready);
      const brand = page.getByRole('banner').getByRole('link', { name: /Translation Manual/ });
      await expect(brand.locator('svg.qm-brand__mark')).toBeVisible();
      const name = brand.locator('.qm-brand__name');
      const [needs, has] = await name.evaluate((el) => [el.scrollWidth, el.clientWidth]);
      const row = await page
        .locator('.qm-header__inner > *, .qm-brand > *')
        .evaluateAll((els) => els.map((el) => `${el.classList[0]} ${el.getBoundingClientRect().width.toFixed(1)}`));
      expect(needs, `the name needs ${needs}px and has ${has}px; the header: ${row.join(', ')}`).toBeLessThanOrEqual(
        has,
      );
      const search = (await page.getByRole('banner').getByRole('button', { name: 'Search' }).boundingBox())!;
      const box = (await name.boundingBox())!;
      expect(box.x + box.width).toBeLessThanOrEqual(search.x);
    });
  });
}

test.describe('at 390px', () => {
  test.use({ viewport: { width: 390, height: 900 } });

  test('no page is wider than the window', async ({ page }) => {
    for (const path of PAGES) {
      await open(page, path);
      await page.evaluate(() => document.fonts.ready);
      const [scrollWidth, innerWidth] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        window.innerWidth,
      ]);
      expect(scrollWidth, path).toBeLessThanOrEqual(innerWidth);
    }
  });

  test('without scripts the contents follow the text and there is no menu button', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto(`${SITE}/review-round/`);
    await expect(menuButton(page)).toBeHidden();
    await expect(rail(page)).toBeVisible();
    await expectContents(page, '/review-round/');
    const main = (await page.locator('main').boundingBox())!;
    expect((await rail(page).boundingBox())!.y).toBeGreaterThan(main.y + main.height - 1);
    await ctx.close();
  });
});

test.describe('requests', () => {
  /** Opens every page, then uses the shell: the drawer, the toggle and a search. */
  async function useTheShell(page: Page, site: string) {
    const requests: Request[] = [];
    page.on('request', (r) => requests.push(r));
    for (const path of PAGES) await open(page, `${site}${path}`);
    await menuButton(page).click();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /^Colour theme/ }).click();
    await page.getByRole('banner').getByRole('button', { name: 'Search' }).click();
    await page.getByRole('dialog').getByRole('searchbox').fill('review');
    await expect(page.getByRole('dialog').getByRole('option').first()).toBeVisible();
    return requests.map((r) => r.url());
  }

  test.use({ viewport: { width: 390, height: 900 } });

  test('a static build makes no request to another origin', async ({ page }) => {
    const urls = await useTheShell(page, DARK_SITE);
    const origin = new URL(DARK_SITE).origin;
    expect(urls.filter((u) => new URL(u).origin !== origin)).toEqual([]);
  });

  test('under myst start, no request leaves the machine', async ({ page }) => {
    // mystmd serves the content's images and its reload socket from a
    // content server on another local port.
    const urls = await useTheShell(page, SITE);
    expect(urls.filter((u) => new URL(u).hostname !== 'localhost')).toEqual([]);
  });
});
