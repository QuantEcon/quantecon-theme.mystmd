import { readFileSync } from 'node:fs';
import { test, expect, type Locator, type Page } from '@playwright/test';
import { BASE_PATH, BASE_SITE } from './sites';

/**
 * The Cite menu (app/components/CiteMenu.tsx, on the shared Disclosure):
 * the cover's Cite button, after Download PDF; the masthead's quotation-mark
 * icon, after the PDF icon; below 600px, "Cite this book" in the drawer. Each
 * opens a panel with tabs for APA, Chicago and BibTeX over the citation,
 * then Copy, Download .bib and .ris. The citation is generated from the
 * fixture's metadata (app/cite.ts, whose unit tests cover the styles): two
 * authors, the date, the DOI, the colon's subtitle, and the `publisher`
 * option. The base-URL site also sets `citation_bib`, the book's own BibTeX
 * file (tests/fixture/citation.bib), which its BibTeX tab shows and its
 * Download .bib serves as it is.
 */

const APA =
  'Example, A., & Núñez, B. (2024). A fixture book: Theory and practice. Example University Press. https://doi.org/10.0000/fixture';
const CHICAGO =
  'Example, Ada, and Bea Núñez. A Fixture Book: Theory and Practice. Example University Press, 2024. https://doi.org/10.0000/fixture.';
const BIBTEX = [
  '@book{example2024fixture,',
  '  author    = {Example, Ada and Núñez, Bea},',
  '  title     = {{A Fixture Book: Theory and Practice}},',
  '  publisher = {Example University Press},',
  '  year      = {2024},',
  '  doi       = {10.0000/fixture}',
  '}',
  '',
].join('\n');
const RIS = [
  'TY  - BOOK',
  'AU  - Example, Ada',
  'AU  - Núñez, Bea',
  'TI  - A Fixture Book: Theory and Practice',
  'PY  - 2024',
  'PB  - Example University Press',
  'DO  - 10.0000/fixture',
  'ER  - ',
  '',
].join('\r\n');
/** The book's own BibTeX file, which the base-URL site serves. */
const OWN_BIB = readFileSync(new URL('../fixture/citation.bib', import.meta.url), 'utf8');

/** Fails the test on any uncaught error, including React hydration errors (#418/#423). */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

/** Resolves once the page has hydrated and React has reported any hydration error. */
async function hydrated(page: Page) {
  await page.waitForFunction(() => history.scrollRestoration === 'manual');
}

const coverButton = (page: Page) =>
  page.locator('.qb-hero__actions').getByRole('button', { name: 'Cite', exact: true });
const mastheadButton = (page: Page) =>
  page.locator('.qb-masthead').getByRole('button', { name: 'Cite this book', exact: true });
/** The panel a disclosure button controls. */
const panelOf = async (page: Page, button: Locator) => page.locator(`#${await button.getAttribute('aria-controls')}`);
/** A computed style of an element. */
const style = (l: Locator, prop: string) => l.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);
/** What a token's colour computes to, as a background, on this page now. */
const token = (page: Page, name: string) =>
  page.evaluate((n) => {
    const probe = document.createElement('div');
    probe.style.background = `var(${n})`;
    document.body.append(probe);
    const value = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return value;
  }, name);

/** The panel's parts. */
function parts(panel: Locator) {
  return {
    tablist: panel.getByRole('tablist', { name: 'Citation style' }),
    tab: (name: string) => panel.getByRole('tab', { name, exact: true }),
    text: panel.getByRole('tabpanel'),
    copy: panel.getByRole('button', { name: /^Cop(y|ied)$/ }),
    bib: panel.getByRole('button', { name: 'Download .bib', exact: true }),
    ris: panel.getByRole('button', { name: 'Download .ris', exact: true }),
    status: panel.getByRole('status'),
  };
}

/** Opens the cover's Cite panel and returns it. */
async function openCover(page: Page) {
  const button = coverButton(page);
  const panel = await panelOf(page, button);
  await button.click();
  await expect(panel).toBeVisible();
  return panel;
}

test.describe('the Cite menu', () => {
  test("the cover's Cite button, after Download PDF, opens the citation in APA first", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    await hydrated(page);
    const button = coverButton(page);
    const pdf = page.locator('.qb-hero__actions').getByRole('button', { name: 'Download PDF', exact: true });
    // A cover button, after Download PDF, with the quotation-mark icon and a
    // chevron, as the cover's other menus have.
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(button).toHaveClass(/\bqb-btn\b/);
    await expect(button.locator('svg path').first()).toHaveAttribute('d', /^M5 17c2-1/);
    await expect(button.locator('.qb-disclosure__chevron')).toBeVisible();
    const after = await button.evaluate(
      (b, p) => !!(p!.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING),
      await pdf.elementHandle(),
    );
    expect(after).toBe(true);
    for (const prop of ['height', 'font-size', 'background-color']) {
      expect(await style(button, prop), prop).toBe(await style(pdf, prop));
    }
    // At this width the cover's buttons sit on one row, each 44px high or more.
    const row = await page
      .locator('.qb-hero__actions > *')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect()).map((r) => ({ top: r.top, height: r.height })));
    expect(row.length).toBeGreaterThanOrEqual(4);
    for (const r of row) {
      expect(Math.abs(r.top - row[0].top)).toBeLessThanOrEqual(1);
      expect(r.height).toBeGreaterThanOrEqual(44);
    }

    const panel = await openCover(page);
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(panel).toHaveAttribute('role', 'group');
    await expect(panel).toHaveAttribute('aria-label', 'Cite this book');
    // About 340px wide, under the button, at its start.
    const p = (await panel.boundingBox())!;
    const b = (await button.boundingBox())!;
    expect(p.width).toBeGreaterThanOrEqual(330);
    expect(p.width).toBeLessThanOrEqual(350);
    expect(Math.abs(p.x - b.x)).toBeLessThanOrEqual(1);
    expect(p.y).toBeGreaterThan(b.y + b.height);

    const { tablist, tab, text, copy, bib, ris, status } = parts(panel);
    await expect(tablist).toBeVisible();
    await expect(tablist.getByRole('tab')).toHaveText(['APA', 'Chicago', 'BibTeX']);
    await expect(tab('APA')).toHaveAttribute('aria-selected', 'true');
    await expect(tab('Chicago')).toHaveAttribute('aria-selected', 'false');
    // One tabpanel showing, the selected tab's, labelled by it.
    await expect(text).toHaveCount(1);
    await expect(text).toHaveAttribute('id', (await tab('APA').getAttribute('aria-controls'))!);
    await expect(text).toHaveAttribute('aria-labelledby', (await tab('APA').getAttribute('id'))!);
    await expect(text).toHaveText(APA);
    await expect(text.locator('i')).toHaveText('A fixture book: Theory and practice');
    // The selected tab underlined in the accent, the others not; the
    // citation on the raised ground.
    const accent = await token(page, '--qb-blue');
    expect(await style(tab('APA'), 'border-bottom-color')).toBe(accent);
    expect(await style(tab('Chicago'), 'border-bottom-color')).toBe('rgba(0, 0, 0, 0)');
    expect(await style(text, 'background-color')).toBe(await token(page, '--qb-paper-2'));
    // Copy filled in the accent, with its icon; the downloads drawn as the
    // cover's other buttons.
    expect(await style(copy, 'background-color')).toBe(accent);
    await expect(copy.locator('svg')).toHaveCount(1);
    await expect(bib).toBeVisible();
    // ".ris" on the button; "Download" is in its name, as hidden text.
    await expect(ris).toBeVisible();
    expect((await ris.locator('.sr-only').boundingBox())?.width ?? 0).toBeLessThanOrEqual(1);
    await expect(status).toHaveText('');
    // Each control keeps a hit area a finger can use.
    for (const control of [tab('APA'), copy, bib, ris]) {
      expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(36);
    }
    // citation_publisher names the publisher too.
    await expect(page.locator('meta[name="citation_publisher"]')).toHaveAttribute('content', 'Example University Press');
    expect(errors).toEqual([]);
  });

  test('each tab shows its style: Chicago, and BibTeX in the mono face', async ({ page }) => {
    await page.goto('/');
    await hydrated(page);
    const panel = await openCover(page);
    const { tab, text } = parts(panel);
    await tab('Chicago').click();
    await expect(tab('Chicago')).toHaveAttribute('aria-selected', 'true');
    await expect(tab('APA')).toHaveAttribute('aria-selected', 'false');
    await expect(text).toHaveText(CHICAGO);
    await expect(text.locator('i')).toHaveText('A Fixture Book: Theory and Practice');
    await tab('BibTeX').click();
    expect(await text.textContent()).toBe(BIBTEX.trimEnd());
    expect(await style(text, 'font-family')).toMatch(/IBM Plex Mono/);
  });

  test('the tabs by keyboard: the arrows move and select, Home and End, then Tab to the text and the buttons', async ({
    page,
  }) => {
    await page.goto('/');
    await hydrated(page);
    const button = coverButton(page);
    const panel = await panelOf(page, button);
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(panel).toBeVisible();
    const { tab, text, copy, bib, ris } = parts(panel);
    // The selected tab alone is in the tab order.
    await page.keyboard.press('Tab');
    await expect(tab('APA')).toBeFocused();
    await expect(panel.locator('[role="tab"][tabindex="0"]')).toHaveCount(1);

    // An arrow with Ctrl is the system's, not the tabs'.
    await page.keyboard.press('Control+ArrowRight');
    await expect(tab('APA')).toBeFocused();
    await expect(tab('APA')).toHaveAttribute('aria-selected', 'true');

    const expectSelected = async (name: string) => {
      await expect(tab(name)).toBeFocused();
      await expect(tab(name)).toHaveAttribute('aria-selected', 'true');
      await expect(tab(name)).toHaveAttribute('tabindex', '0');
      await expect(panel.locator('[role="tab"][aria-selected="true"]')).toHaveCount(1);
      await expect(text).toHaveAttribute('aria-labelledby', (await tab(name).getAttribute('id'))!);
    };
    await page.keyboard.press('ArrowRight');
    await expectSelected('Chicago');
    await expect(text).toHaveText(CHICAGO);
    await page.keyboard.press('ArrowRight');
    await expectSelected('BibTeX');
    // From the last, round to the first, and back.
    await page.keyboard.press('ArrowRight');
    await expectSelected('APA');
    await page.keyboard.press('ArrowLeft');
    await expectSelected('BibTeX');
    await page.keyboard.press('Home');
    await expectSelected('APA');
    await page.keyboard.press('End');
    await expectSelected('BibTeX');
    // Then the citation, which can be read and selected, with the focus ring,
    // and the buttons.
    await page.keyboard.press('Tab');
    await expect(text).toBeFocused();
    expect(await style(text, 'outline-style')).toBe('solid');
    for (const control of [copy, bib, ris]) {
      await page.keyboard.press('Tab');
      await expect(control).toBeFocused();
    }
    // Escape closes it, the focus back on Cite.
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(button).toBeFocused();
  });

  test('Copy puts the selected style on the clipboard as plain text, and says so', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/');
    await hydrated(page);
    const panel = await openCover(page);
    const { tab, copy, status } = parts(panel);
    const clipboard = () => page.evaluate(() => navigator.clipboard.readText());

    await copy.click();
    // A live region announces it; the button says it too, for a while.
    await expect(status).toHaveText('Copied');
    await expect(copy).toHaveText('Copied');
    expect(await clipboard()).toBe(APA);
    await expect(copy).toHaveText('Copy', { timeout: 5000 });
    await expect(status).toHaveText('');

    await tab('Chicago').click();
    await copy.click();
    await expect(status).toHaveText('Copied');
    expect(await clipboard()).toBe(CHICAGO);

    await tab('BibTeX').click();
    await copy.click();
    await expect(status).toHaveText('Copied');
    expect((await clipboard()).trimEnd()).toBe(BIBTEX.trimEnd());
  });

  test('without the Clipboard API, Copy selects the citation and says how to copy it', async ({ page }) => {
    // As on a page served over plain HTTP, and with execCommand refused.
    await page.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'clipboard', { get: () => undefined, configurable: true });
      document.execCommand = () => false;
    });
    await page.goto('/');
    await hydrated(page);
    const panel = await openCover(page);
    const { copy, status } = parts(panel);
    await copy.click();
    await expect(status).toHaveText(/^Selected: press (Ctrl\+C|⌘C) to copy$/);
    expect(await page.evaluate(() => window.getSelection()?.toString())).toBe(APA);
    // Shown, not only announced, under the buttons, until the next tab.
    await expect(status).toBeVisible();
    const hint = (await status.boundingBox())!;
    expect(hint.width).toBeGreaterThan(50);
    expect(hint.y).toBeGreaterThan((await copy.boundingBox())!.y);
    await page.waitForTimeout(2500);
    await expect(status).toHaveText(/^Selected/);
    await parts(panel).tab('Chicago').click();
    await expect(status).toHaveText('');
  });

  test('Download .bib and .ris save the citation, made in the browser and named from the title', async ({ page }) => {
    await page.goto('/');
    await hydrated(page);
    const panel = await openCover(page);
    const { bib, ris } = parts(panel);
    for (const [button, name, content] of [
      [bib, 'a-fixture-book.bib', BIBTEX],
      [ris, 'a-fixture-book.ris', RIS],
    ] as const) {
      const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
      expect(download.suggestedFilename()).toBe(name);
      expect(download.url()).toMatch(/^blob:/);
      expect(readFileSync((await download.path())!, 'utf8')).toBe(content);
    }
    // The panel stays open, to copy too.
    await expect(panel).toBeVisible();
  });

  test('the masthead: a quotation-mark icon after the PDF icon, on every page, opening the same panel', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    await hydrated(page);
    const bar = page.locator('.qb-masthead');
    const icon = mastheadButton(page);
    const pdf = bar.getByRole('button', { name: 'Download PDF', exact: true });
    const toggle = bar.getByRole('button', { name: 'Toggle dark mode' });
    await expect(icon).toBeVisible();
    await expect(icon).toHaveAttribute('title', 'Cite this book');
    await expect(icon.locator('.qb-disclosure__chevron')).toHaveCount(0);
    // The toggle's 34px square, ground and colour, between the PDF icon and the toggle.
    const box = (await icon.boundingBox())!;
    expect(box.width).toBe(34);
    expect(box.height).toBe(34);
    expect((await pdf.boundingBox())!.x).toBeLessThan(box.x);
    expect(box.x).toBeLessThan((await toggle.boundingBox())!.x);
    for (const prop of ['background-color', 'color', 'border-top-color']) {
      expect(await style(icon, prop), prop).toBe(await style(toggle, prop));
    }
    // The keyboard reaches it after the PDF icon.
    await pdf.focus();
    await page.keyboard.press('Tab');
    await expect(icon).toBeFocused();
    expect(await style(icon, 'outline-style')).toBe('solid');

    await page.keyboard.press('Enter');
    const panel = await panelOf(page, icon);
    await expect(panel).toBeVisible();
    // At the icon's end, inside the screen.
    const p = (await panel.boundingBox())!;
    expect(Math.abs(p.x + p.width - (box.x + box.width))).toBeLessThanOrEqual(1);
    expect(p.x).toBeGreaterThanOrEqual(11);
    await expect(parts(panel).text).toHaveText(APA);
    // Opening the PDF menu closes it: one menu at a time.
    await pdf.click();
    await expect(panel).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('below 600px: "Cite this book" in the drawer, opening the panel in place', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const errors = watchErrors(page);
    // On a wide screen the drawer does not repeat it.
    await page.goto('/ch-one/');
    await hydrated(page);
    await page.locator('.qb-burger').click();
    const drawer = page.locator('#qb-drawer');
    await expect(drawer).toHaveAttribute('data-open', '');
    const item = drawer.getByRole('button', { name: 'Cite this book', exact: true });
    await expect(item).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(drawer).not.toHaveAttribute('data-open', '');

    // On a phone the masthead drops its icon, and the drawer has the item.
    await page.setViewportSize({ width: 390, height: 800 });
    await expect(mastheadButton(page)).toBeHidden();
    await page.locator('.qb-burger').click();
    await expect(drawer).toHaveAttribute('data-open', '');
    // Once it has slid in, so the boxes below are where they stay.
    await drawer.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    await expect(item).toBeVisible();
    await expect(item).toHaveAttribute('aria-expanded', 'false');
    // After the PDFs and before the drawer's next row, whatever that is, a
    // drawer row like them.
    const pdfs = drawer.locator('a.qb-drawer__pdf');
    const next = drawer.locator('.qb-drawer__cite ~ *, .qb-drawer__more ~ *').first();
    const ys = await Promise.all([pdfs.last(), item, next].map(async (l) => (await l.boundingBox())!.y));
    expect(ys).toEqual([...ys].sort((a, b) => a - b));
    for (const prop of ['font-size', 'color', 'padding-left']) {
      expect(await style(item, prop), prop).toBe(await style(pdfs.first(), prop));
    }
    await expect(item.locator('svg path')).toHaveAttribute('d', /^M5 17c2-1/);

    // The keyboard reaches it after the PDFs; Enter opens the panel under it,
    // within the drawer.
    await pdfs.last().focus();
    await page.keyboard.press('Tab');
    await expect(item).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(item).toHaveAttribute('aria-expanded', 'true');
    const panel = await panelOf(page, item);
    await expect(panel).toBeVisible();
    const i = (await item.boundingBox())!;
    const p = (await panel.boundingBox())!;
    const d = (await drawer.boundingBox())!;
    expect(p.y).toBeGreaterThanOrEqual(i.y + i.height);
    expect(p.x).toBeGreaterThanOrEqual(d.x);
    expect(p.x + p.width).toBeLessThanOrEqual(d.x + d.width);
    // The next row follows the panel.
    expect((await next.boundingBox())!.y).toBeGreaterThan(p.y + p.height - 1);
    const { tab, text, copy, status } = parts(panel);
    await expect(text).toHaveText(APA);
    // The tabs and Copy work here too.
    await page.keyboard.press('Tab');
    await expect(tab('APA')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(text).toHaveText(CHICAGO);
    await copy.click();
    await expect(status).toHaveText('Copied');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(CHICAGO);
    // Escape closes the panel and leaves the drawer open, the focus on the
    // item; a second Escape closes the drawer.
    await tab('Chicago').focus();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(drawer).toHaveAttribute('data-open', '');
    await expect(item).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(drawer).not.toHaveAttribute('data-open', '');

    // Opened while the drawer is still sliding in, the panel ends up inside
    // the drawer too: it moves with it, not pinned to the screen's edge.
    await drawer.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    await page.locator('.qb-burger').click();
    await expect(drawer).toHaveAttribute('data-open', '');
    await item.focus();
    await expect(item).toBeFocused();
    // Still sliding in as the panel opens, or this checks nothing.
    expect(await drawer.evaluate((el) => el.getAnimations().length)).toBeGreaterThan(0);
    await page.keyboard.press('Enter');
    await expect(panel).toBeVisible();
    await drawer.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    const d2 = (await drawer.boundingBox())!;
    const p2 = (await panel.boundingBox())!;
    expect(d2.x).toBe(0);
    expect(p2.x).toBeGreaterThanOrEqual(d2.x);
    expect(p2.x + p2.width).toBeLessThanOrEqual(d2.x + d2.width);
    expect(errors).toEqual([]);
  });

  test("on a phone the cover's panel stays inside the screen", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/');
    await hydrated(page);
    const panel = await openCover(page);
    const p = (await panel.boundingBox())!;
    expect(p.x).toBeGreaterThanOrEqual(11);
    expect(p.x + p.width).toBeLessThanOrEqual(390 - 11);
    // The citation wraps inside it: nothing scrolls sideways.
    for (const name of ['APA', 'Chicago', 'BibTeX']) {
      await parts(panel).tab(name).click();
      const text = parts(panel).text;
      expect(await text.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`the panel takes the theme's tokens in ${scheme}`, async ({ page }) => {
      await page.addInitScript((s) => localStorage.setItem('myst:theme', s), scheme);
      await page.goto('/');
      await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${scheme}\\b`));
      await hydrated(page);
      const panel = await openCover(page);
      const { tab, text, copy, bib } = parts(panel);
      expect(await style(panel, 'background-color')).toBe(await token(page, '--qb-paper'));
      expect(await style(text, 'background-color')).toBe(await token(page, '--qb-paper-2'));
      expect(await style(text, 'color')).toBe(await token(page, '--qb-ink'));
      expect(await style(tab('APA'), 'border-bottom-color')).toBe(await token(page, '--qb-blue'));
      expect(await style(tab('Chicago'), 'color')).toBe(await token(page, '--qb-muted'));
      expect(await style(copy, 'background-color')).toBe(await token(page, '--qb-blue'));
      expect(await style(bib, 'color')).toBe(await token(page, '--qb-ink'));
      if (scheme === 'dark') expect(await token(page, '--qb-paper')).not.toBe('rgb(250, 248, 243)');
    });
  }

  test('in a right-to-left edition the panel opens to the other side and the arrows follow the reading', async ({
    page,
  }) => {
    await page.goto('/');
    await hydrated(page);
    await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
    const button = coverButton(page);
    const panel = await openCover(page);
    // At the button's start, now its right edge.
    const b = (await button.boundingBox())!;
    const p = (await panel.boundingBox())!;
    expect(Math.abs(p.x + p.width - (b.x + b.width))).toBeLessThanOrEqual(1);
    // The tabs run right to left: the first is the rightmost.
    const { tab } = parts(panel);
    expect((await tab('APA').boundingBox())!.x).toBeGreaterThan((await tab('Chicago').boundingBox())!.x);
    // ArrowLeft goes to the next tab, ArrowRight back.
    await tab('APA').focus();
    await page.keyboard.press('ArrowLeft');
    await expect(tab('Chicago')).toBeFocused();
    await expect(tab('Chicago')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowRight');
    await expect(tab('APA')).toBeFocused();
    await expect(tab('APA')).toHaveAttribute('aria-selected', 'true');
    // The masthead's opens at its icon's end, now its left edge.
    const icon = mastheadButton(page);
    const mastheadPanel = await panelOf(page, icon);
    await icon.click();
    await expect(mastheadPanel).toBeVisible();
    const ib = (await icon.boundingBox())!;
    const mp = (await mastheadPanel.boundingBox())!;
    expect(Math.abs(mp.x - ib.x)).toBeLessThanOrEqual(1);
    expect(mp.x + mp.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  });
});

/**
 * The book's own BibTeX file (`citation_bib`), on the base-URL site, which
 * sets it (playwright.config.ts): read on the server when the page is
 * rendered, so the panel needs no request; the BibTeX tab shows it and
 * Download .bib serves it as it is. APA, Chicago and RIS still come from the
 * metadata.
 */
test.describe("the book's own BibTeX file", () => {
  const at = (path: string) => `${BASE_SITE}${BASE_PATH}${path}`;

  test('the BibTeX tab shows it and Download .bib serves it as it is', async ({ page }) => {
    const errors = watchErrors(page);
    // In the page as served: read on the server, not fetched by the page.
    const html = await (await page.request.get(at('/'))).text();
    expect(html).toContain('Example_Nunez_2024');
    const bibRequests: string[] = [];
    page.on('request', (r) => {
      if (/\.bib$/.test(new URL(r.url()).pathname)) bibRequests.push(r.url());
    });

    for (const path of ['/', '/ch-one/']) {
      await page.goto(at(path));
      await hydrated(page);
      const button = path === '/' ? coverButton(page) : mastheadButton(page);
      const panel = await panelOf(page, button);
      await button.click();
      await expect(panel).toBeVisible();
      const { tab, text, bib, ris } = parts(panel);
      await expect(text).toHaveText(APA);
      await tab('BibTeX').click();
      expect(await text.textContent()).toBe(OWN_BIB.trimEnd());

      const [download] = await Promise.all([page.waitForEvent('download'), bib.click()]);
      expect(download.suggestedFilename()).toBe('a-fixture-book.bib');
      expect(readFileSync((await download.path())!, 'utf8')).toBe(OWN_BIB);
      const [risDownload] = await Promise.all([page.waitForEvent('download'), ris.click()]);
      expect(readFileSync((await risDownload.path())!, 'utf8')).toBe(RIS);
    }
    expect(bibRequests).toEqual([]);
    expect(errors).toEqual([]);
  });
});
