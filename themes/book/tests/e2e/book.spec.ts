import { readFileSync } from 'node:fs';
import { test, expect, type Locator, type Page } from '@playwright/test';
import katex from 'katex';
import { NO_CODE_SITE, ONE_PDF_SITE } from './sites';

/** Fails the test on any uncaught error, including React hydration errors (#418/#423). */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

/**
 * Resolves once the page has hydrated and React has reported any hydration
 * error, so that `watchErrors` has seen it. React Router's
 * `<ScrollRestoration>` sets `history.scrollRestoration` in an effect, and
 * React 19 runs effects only after it reports hydration errors.
 */
async function hydrated(page: Page) {
  await page.waitForFunction(() => history.scrollRestoration === 'manual');
}

test.describe('cover', () => {
  test('title, authors, actions and citation meta', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    await expect(page.locator('.qb-hero h1')).toContainText('A Fixture Book');
    await expect(page.locator('.qb-hero__vol')).toHaveText('Theory and Practice');
    await expect(page.locator('.qb-hero__author')).toHaveCount(2);
    await expect(page.locator('.qb-hero__author').first()).toContainText('Example University');
    await expect(page.getByRole('link', { name: 'Read online' })).toHaveAttribute('href', /\/contents\/?$/);
    // The fixture's PDFs and code links (the masthead has them too: "the
    // book's PDF and source", "the Code menu"). It has two PDFs, so Download
    // PDF opens a menu of them ("the PDF menu"), and a `code` part, so Code
    // opens a menu of its links in place of the Source button.
    const actions = page.locator('.qb-hero__actions');
    await expect(actions.getByRole('button', { name: 'Download PDF', exact: true })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    await expect(actions.getByRole('button', { name: 'Code', exact: true })).toHaveAttribute('aria-expanded', 'false');
    await expect(actions.getByRole('link', { name: /^Source/ })).toHaveCount(0);
    await expect(page.locator('meta[name="citation_title"]')).toHaveAttribute('content', /A Fixture Book/);
    await expect(page.locator('meta[name="citation_doi"]')).toHaveAttribute('content', '10.0000/fixture');
    expect(errors).toEqual([]);
  });

  test('cover art: the project thumbnail on the drawn book', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    const art = page.locator('.qb-bookcover__art img');
    await expect(art).toHaveCount(1);
    // Loaded, not a broken image: the URL is used as mystmd gives it.
    await expect.poll(() => art.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

  test('the About text holds the measure, on a wide screen and a narrow one', async ({ page }) => {
    // From 1080px the chapter grid sets aside a margin column for notes. The
    // About section must make room for it, not take it out of the text, which
    // then ran at half the measure. The measure is read from a chapter on a
    // wide screen, where its text is exactly that wide; below 1080px the
    // About section's own cap holds it there.
    const width = (p: Element) => p.getBoundingClientRect().width;
    await page.goto('/ch-one/');
    const measure = await page.locator('.qb-article > p').first().evaluate(width);
    for (const viewport of [1360, 1000]) {
      await page.setViewportSize({ width: viewport, height: 900 });
      await page.goto('/');
      const about = await page.locator('.qb-about .qb-article > p').first().evaluate(width);
      // On a wide screen the cover's wrap (1120px less its padding) can leave
      // the section a little short of the measure plus the margin column, and
      // the text a little under the measure (694px of 703 at 1360px, with the
      // 19px root): never over it, and not the half it had before.
      expect(about, `at ${viewport}px`).toBeLessThanOrEqual(measure + 0.5);
      expect(about, `at ${viewport}px`).toBeGreaterThan(measure * 0.97);
    }
  });
});

test.describe('head links', () => {
  // The shared Document emits the icon and the consumer's stylesheet under the
  // base URL. A route's `links()` cannot see the base, so an icon declared
  // there sat beside the Document's on every page and 404ed on a book served
  // under a sub-path (#235).
  test('one icon and one consumer stylesheet, and both load', async ({ page }) => {
    for (const path of ['/', '/contents/', '/ch-one/']) {
      await page.goto(path);
      const icon = page.locator('head link[rel~="icon"]');
      await expect(icon, `${path}: exactly one icon link`).toHaveCount(1);
      await expect(icon).toHaveAttribute('href', '/favicon.ico');
      const css = page.locator('head link[rel="stylesheet"][href$="/myst-theme.css"]');
      await expect(css, `${path}: exactly one consumer stylesheet`).toHaveCount(1);
      for (const link of [icon, css]) {
        const url = await link.evaluate((el: HTMLLinkElement) => el.href);
        expect((await page.request.get(url)).status(), url).toBe(200);
      }
    }
  });

  // The fixture sets no `favicon`, so the icon is the theme's own, QuantEcon's,
  // served from the bundle. The shared loader's fallback fetched mystmd.org's
  // icon at build time, and a static build failed when it could not. The
  // static build writes it as favicon.ico, which a file server types by its
  // extension, so the bytes, not the Content-Type, say which icon it is.
  test("with no favicon option, the icon is QuantEcon's, from the bundle", async ({ page }) => {
    await page.goto('/');
    const url = await page.locator('head link[rel~="icon"]').evaluate((el: HTMLLinkElement) => el.href);
    const response = await page.request.get(url);
    expect(response.status(), url).toBe(200);
    const bundled = readFileSync(new URL('../../app/quantecon-favicon.png', import.meta.url));
    expect(Buffer.compare(await response.body(), bundled), 'the icon is app/quantecon-favicon.png').toBe(0);
  });
});

test.describe('contents', () => {
  test('front matter in roman numerals, parts, glosses, and not itself', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/contents/');
    const items = page.locator('.qb-toc__item');
    await expect(items).toHaveCount(4);
    await expect(items.nth(0)).toContainText('i');
    await expect(items.nth(0)).toContainText('Preface');
    await expect(page.locator('.qb-toc__part-label')).toContainText(['Front Matter', 'Foundations', 'Applications']);
    await expect(page.locator('.qb-toc__desc')).toHaveText('Metric spaces and contractions.');
    await expect(page.locator('.qb-toc')).not.toContainText('Contents');
    expect(errors).toEqual([]);
  });

  test('only the page with the slug `contents` is the contents page', async ({ page }) => {
    // The slug is the one way to name the contents page.
    const errors = watchErrors(page);
    await page.goto('/contents/');
    await hydrated(page);
    await expect(page.locator('.qb-toc-head')).toHaveCount(1);
    await expect(page.locator('.qb-chapter-head')).toHaveCount(0);
    // The drawer's first link is to this page, and says so.
    await expect(page.locator('#qb-drawer a.qb-drawer__contents')).toHaveAttribute('aria-current', 'page');
    // The first chapter still sets the old `site: { layout: contents }`. The
    // template no longer declares `layout`, so mystmd drops the key before
    // the theme sees it (the fixture build warns "'site' extra key ignored:
    // layout"). This checks what an author who still sets it gets: a
    // chapter. `BookPage` reads only the slug.
    await page.goto('/ch-one/');
    await hydrated(page);
    await expect(page.locator('.qb-chapter-head h1')).toContainText('Operators');
    await expect(page.locator('.qb-toc-head')).toHaveCount(0);
    await expect(page.locator('.qb-toc')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});

test.describe('chapter', () => {
  test('opener, breadcrumb and its menus', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    await expect(page.locator('.qb-chapter-head h1')).toContainText('Operators');
    await expect(page.locator('.qb-chapter-head .qb-eyebrow')).toHaveText('Part I · Foundations');
    await expect(page.locator('.qb-lede')).toHaveText('Metric spaces and contractions.');
    const chap = page.locator('.qb-crumb--chap .qb-crumb__btn');
    await expect(chap).toContainText('Operators');
    await page.locator('.qb-crumb--part .qb-crumb__btn').click();
    const partMenu = page.locator('#qb-crumb-part');
    await expect(partMenu).toBeVisible();
    await expect(partMenu).toContainText('Applications');
    await page.keyboard.press('Escape');
    await expect(partMenu).toBeHidden();
    await page.locator('.qb-crumb--sec .qb-crumb__btn').click();
    await expect(page.locator('#qb-crumb-sec')).toContainText('Lists');
    expect(errors).toEqual([]);
  });

  test('theorem environments take the numbering template', async ({ page }) => {
    await page.goto('/ch-one/');
    const theorem = page.locator('.qb-env[data-kind="theorem"]');
    await expect(theorem.locator('.qb-env__tag')).toContainText('Theorem');
    await expect(theorem.locator('.qb-env__name')).toContainText('Banach');
    // `numbering: {proof:property: {template: 'Fact %s'}}` heads it "Fact".
    await expect(page.locator('.qb-env[data-kind="property"] .qb-env__tag')).toContainText('Fact');
    await expect(page.locator('.qb-env[data-kind="proof"] .qb-env__tag')).toContainText('Proof');
  });

  test('code cards name the language and copy', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/ch-two/');
    const cards = page.locator('.qb-codecard');
    // Python and Julia, six more for tests/e2e/code-tokens.spec.ts, and a
    // line too long for the text column ("wide blocks").
    await expect(cards).toHaveCount(9);
    await expect(cards.nth(0).locator('.qb-codecard__lang')).toHaveText('Python');
    await expect(cards.nth(1).locator('.qb-codecard__lang')).toHaveText('Julia');
    await expect(cards.nth(0).locator('.hljs-keyword').first()).toHaveText('def');
    await cards.nth(0).locator('.qb-codecard__copy').click();
    await expect(cards.nth(0).locator('.qb-codecard__copy')).toHaveText('copied');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('return 2 * x');
  });

  // KaTeX renders an expression twice, as MathML and as HTML; the copy
  // handler puts it on the clipboard once, as its TeX.
  test('copied maths pastes once, as its TeX', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    await page.evaluate(() => {
      const p = Array.from(document.querySelectorAll('p')).find((el) =>
        el.textContent!.startsWith('A contraction'),
      )!;
      getSelection()!.selectAllChildren(p);
    });
    await page.keyboard.press('ControlOrMeta+C');
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(text).toBe('A contraction shrinks distances by a factor $\\beta \\in (0, 1)$ at each step.');
    expect(errors).toEqual([]);
  });

  test('drawer, and previous / next', async ({ page }) => {
    await page.goto('/ch-one/');
    const drawer = page.locator('#qb-drawer');
    await expect(drawer).not.toHaveAttribute('data-open', '');
    // Closed, the drawer is off-canvas and out of the tab order.
    await expect(drawer).toHaveAttribute('inert', '');
    await page.locator('.qb-burger').click();
    await expect(drawer).not.toHaveAttribute('inert', '');
    await expect(drawer).toHaveAttribute('data-open', '');
    await expect(drawer.locator('[aria-current="page"]')).toContainText('Operators');
    // The contents page is the drawer's first link; the masthead has no
    // link of its own to it: with the fixture's two PDFs and its `code` part,
    // its PDF and Code icons open menus, and it has no icon link.
    const contents = drawer.locator('a').first();
    await expect(contents).toHaveText('Contents');
    await expect(contents).toHaveAttribute('href', /\/contents\/?$/);
    await expect(page.locator('.qb-masthead a.qb-icon')).toHaveCount(0);
    await expect(page.locator('.qb-masthead').getByRole('link', { name: 'Contents' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(drawer).not.toHaveAttribute('data-open', '');
    await expect(page.locator('.qb-chap-nav__prev')).toContainText('Preface');
    await expect(page.locator('.qb-chap-nav__next')).toContainText('Computation');
  });
});

test.describe('skip link', () => {
  // It opened under the masthead, where only its lower edge showed.
  test('the first Tab stop is above the masthead', async ({ page }) => {
    await page.goto('/ch-one/');
    await hydrated(page);
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to the text' });
    await expect(skip).toBeFocused();
    const onTop = await skip.evaluate((link) => {
      const { x, y, width, height } = link.getBoundingClientRect();
      return link.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    });
    expect(onTop).toBe(true);
  });

  // The click threw an error, and the next Tab went to the masthead.
  for (const at of ['/', '/contents/', '/ch-one/']) {
    test(`goes to the text at ${at}`, async ({ page }) => {
      const errors = watchErrors(page);
      await page.goto(at);
      await hydrated(page);
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await expect(page.locator('#skip-to-article')).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(page.locator('main :focus')).toHaveCount(1);
      expect(errors).toEqual([]);
    });
  }
});

test.describe('equations', () => {
  // The boxes that let a wide equation scroll hide what sticks out of them
  // above and below. Ink can stick out where KaTeX's own measure says it does
  // not, so the test compares pictures, with the hiding and without it.
  test.use({ deviceScaleFactor: 2 });
  test('a tall equation keeps its top and bottom', async ({ page }) => {
    await page.goto('/ch-one/');
    await hydrated(page);
    const box = page.locator('.qb-math > div').first();
    const equation = katex.renderToString(String.raw`\mathbb{P}(A) := \frac{|A|}{6}`, {
      displayMode: true,
    });
    await box.evaluate((div, html) => {
      div.innerHTML = html;
    }, equation);
    await box.scrollIntoViewIfNeeded();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const { x, y, width, height } = (await box.boundingBox())!;
    const picture = () => page.screenshot({ clip: { x, y: y - 6, width, height: height + 12 } });
    const shown = await picture();
    await page.addStyleTag({
      content: '.qb-math > div, .qb-math .katex-display { overflow: visible !important; }',
    });
    expect(shown.equals(await picture()), 'nothing of the equation is hidden').toBe(true);
  });

  // Upstream makes a fold's body a scroller. The room for a tall equation at
  // its end gave it a scroll bar, and a wide one was cut off at its edge.
  test('a fold that ends in an equation does not scroll', async ({ page }) => {
    await page.goto('/folds/');
    await hydrated(page);
    const folds = page.locator('.qb-article details');
    await expect(folds).toHaveCount(2);
    const scrolled = await folds.evaluateAll((all) =>
      all.map((fold) => {
        (fold as HTMLDetailsElement).open = true;
        const body = fold.querySelector('.details-body')!;
        body.scrollTo({ left: 50, top: 50, behavior: 'instant' });
        return [body.scrollLeft, body.scrollTop];
      }),
    );
    expect(scrolled).toEqual([
      [0, 0],
      [0, 0],
    ]);
  });

  // With no scroller to hold it, a long name in a fold made the page scroll
  test('a long name in a fold breaks on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/folds/');
    await hydrated(page);
    const past = await page.locator('.qb-article details').evaluateAll((all) => {
      for (const fold of all) (fold as HTMLDetailsElement).open = true;
      const { scrollWidth, clientWidth } = document.documentElement;
      return scrollWidth - clientWidth;
    });
    expect(past).toBe(0);
  });
});

test.describe('paper', () => {
  test('the masthead and the previous and next links do not print', async ({ page }) => {
    await page.goto('/ch-one/');
    await expect(page.locator('.qb-chap-nav')).toBeVisible();
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.qb-masthead')).toBeHidden();
    await expect(page.locator('.qb-chap-nav')).toBeHidden();
    await expect(page.locator('.qb-article h1')).toBeVisible();
  });

  // On screen a list of more than fifteen stops there, with a "Show all"
  // button. The browser takes the page as it is when `beforeprint` returns,
  // so the entries are counted in the same step.
  test('every reference prints', async ({ page }) => {
    await page.goto('/many-references/');
    await hydrated(page);
    const entries = page.locator('.myst-bibliography-item');
    await expect(entries).toHaveCount(15);
    const printed = await page.evaluate(() => {
      window.dispatchEvent(new Event('beforeprint'));
      return document.querySelectorAll('.myst-bibliography-item').length;
    });
    expect(printed).toBe(16);
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await expect(entries).toHaveCount(15);
  });

  // Paper is white: a reader in dark mode prints in the light scheme, and is
  // back in the dark after.
  test('a page prints in the light scheme', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('myst:theme', 'dark'));
    await page.goto('/ch-one/');
    await hydrated(page);
    const html = page.locator('html');
    await expect(html).toHaveClass(/\bdark\b/);
    // Two in a row still come back to the dark scheme
    await page.evaluate(() => {
      window.dispatchEvent(new Event('beforeprint'));
      window.dispatchEvent(new Event('beforeprint'));
    });
    await expect(html).toHaveClass(/\blight\b/);
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await expect(html).toHaveClass(/\bdark\b/);
  });
});

test.describe('wide blocks', () => {
  /** An element's box, and whether it or anything in it scrolls sideways. */
  const look = (el: Element) => {
    const r = el.getBoundingClientRect();
    const scrolls = [el, ...el.querySelectorAll('*')].some(
      (e) => /(auto|scroll)/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 1,
    );
    return { left: r.left, right: r.right, width: r.width, centre: r.left + r.width / 2, scrolls };
  };
  const text = (page: Page) => page.locator('.qb-article > p').first().evaluate(look);

  test('the text keeps the measure at every width a screen gives it room for', async ({ page }) => {
    await page.goto('/ch-one/');
    const measure = (await text(page)).width;
    for (const width of [1000, 800]) {
      await page.setViewportSize({ width, height: 900 });
      expect((await text(page)).width, `at ${width}px`).toBeCloseTo(measure, 0);
    }
    // A phone is narrower than the measure: the text fills it, and the page
    // does not scroll sideways.
    await page.setViewportSize({ width: 390, height: 800 });
    expect((await text(page)).width).toBeLessThan(measure);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test('wide maths, code and tables grow into the room beside the text rather than scrolling', async ({ page }) => {
    const noSideScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    // From 1080px the room is the margin column; at 1000px, what the reading
    // area has past the measure.
    for (const width of [1360, 1080, 1000]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/ch-one/');
      const body = await text(page);
      const wide = await page.locator('#eq-wide').evaluate(look);
      expect(wide.scrolls, `eq-wide at ${width}px`).toBe(false);
      expect(wide.right).toBeGreaterThan(body.right + 20);
      // An equation that fits keeps the text's width, centred on the text.
      const fits = await page.locator('#eq-contraction').evaluate(look);
      expect(fits.width).toBeCloseTo(body.width, 0);
      expect(Math.abs(fits.centre - body.centre)).toBeLessThan(1);
      // KaTeX's boxes are full-width blocks, so measure the maths itself:
      // the bounds of its `.base` spans, centred in the display box (the
      // block less its equation number).
      const ink = await page.locator('#eq-contraction').evaluate((el) => {
        const rects = [...el.querySelectorAll('.katex-html > .base')].map((b) => b.getBoundingClientRect());
        const left = Math.min(...rects.map((r) => r.left));
        const right = Math.max(...rects.map((r) => r.right));
        const box = el.querySelector('.katex-display')!.getBoundingClientRect();
        return { ink: (left + right) / 2, box: box.left + box.width / 2 };
      });
      expect(Math.abs(ink.ink - ink.box), `eq-contraction centred at ${width}px`).toBeLessThan(2);
      // A margin note has no room beside it: its maths stays in the note.
      const note = page.locator('.qb-article .myst-aside').first();
      const noteBox = await note.evaluate(look);
      expect((await note.locator('.qb-math').evaluate(look)).right, `margin note at ${width}px`).toBeLessThanOrEqual(
        noteBox.right + 1,
      );
      expect(await noSideScroll(), `ch-one at ${width}px`).toBe(true);

      await page.goto('/ch-two/');
      const right = (await text(page)).right;
      // In an exercise too, past the box's edge.
      const exercise = await page.locator('#ex-double').evaluate(look);
      const inExercise = await page.locator('#ex-double .qb-math').evaluate(look);
      expect(inExercise.scrolls, `exercise maths at ${width}px`).toBe(false);
      expect(inExercise.right).toBeGreaterThan(exercise.right);
      const cards = page.locator('.qb-codecard');
      const long = await cards.filter({ hasText: 'A line of output' }).evaluate(look);
      expect(long.scrolls, `long code at ${width}px`).toBe(false);
      expect(long.right).toBeGreaterThan(right + 20);
      expect((await cards.first().evaluate(look)).width).toBeCloseTo((await text(page)).width, 0);
      // A card clips what overflows it, so it gives no room: its maths
      // scrolls inside it.
      const card = page.locator('.qb-article .myst-card').filter({ hasText: 'A card' });
      const inCard = await card.locator('.qb-math').evaluate(look);
      expect(inCard.right, `card at ${width}px`).toBeLessThanOrEqual((await card.evaluate(look)).right + 1);
      expect(inCard.scrolls).toBe(true);
      const table = await page.locator('.qb-article div:has(> table)').filter({ hasText: '0.007813' }).evaluate(look);
      expect(table.scrolls, `wide table at ${width}px`).toBe(false);
      expect(table.right).toBeGreaterThan(right + 20);
      expect(await noSideScroll(), `ch-two at ${width}px`).toBe(true);
    }
  });
});

/**
 * A block that scrolls sideways shows the book's thin bar (styles/book.css,
 * "Scrollbars"): 10px tall, where Chromium's own is 15px. Measured as the
 * height the bar takes from the block, on every block in the article that
 * overflows: the margin note's equation at 1360px, and the code, tables and
 * maths that run past a narrow page. Headless Chromium hides every
 * scrollbar (`--hide-scrollbars`), so the test launches its own browser
 * without that flag.
 */
test.describe('scrollbars', () => {
  for (const [path, width, kinds] of [
    ['/ch-one/', 1360, ['katex-display']],
    ['/ch-two/', 800, ['katex-display', 'qb-codecard__pre', 'table']],
  ] as const) {
    test(`a block that scrolls sideways has the thin bar: ${kinds.join(', ')} at ${width}px`, async ({ playwright, baseURL }) => {
      const browser = await playwright.chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
      try {
        const ctx = await browser.newContext({ viewport: { width, height: 900 }, baseURL });
        const page = await ctx.newPage();
        await page.goto(path);
        await hydrated(page);
        await page.waitForFunction(() => document.fonts.status === 'loaded');
        const bars = await page.locator('.qb-article').evaluate((article) =>
          [...article.querySelectorAll<HTMLElement>('*')]
            .filter((el) => /auto|scroll/.test(getComputedStyle(el).overflowX) && el.scrollWidth > el.clientWidth)
            .map((el) => {
              const style = getComputedStyle(el);
              const borders = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
              const table = el.querySelector(':scope > table');
              return {
                kind: table ? 'table' : (el.getAttribute('class') ?? el.tagName),
                bar: el.offsetHeight - el.clientHeight - borders,
                // How far the bar's top is below the table's foot: the
                // wrapper's bottom less its bottom border and its bar.
                gap: table
                  ? el.getBoundingClientRect().bottom - parseFloat(style.borderBottomWidth) - (el.offsetHeight - el.clientHeight - borders) - table.getBoundingClientRect().bottom
                  : 0,
              };
            }),
        );
        for (const kind of kinds) {
          expect(bars.some((b) => b.kind.includes(kind)), `a ${kind} that scrolls`).toBe(true);
        }
        for (const { kind, bar, gap } of bars) {
          expect(bar, kind).toBe(10);
          expect(Math.abs(gap), `${kind}: the bar sits under it`).toBeLessThan(1);
        }
      } finally {
        await browser.close();
      }
    });
  }
});

test.describe('notebook', () => {
  test('a chapter with stored outputs renders them, and a figure embeds one', async ({ page }) => {
    const errors = watchErrors(page);
    // A page with outputs once failed to render at all (no execution scope).
    const response = await page.goto('/notebook/');
    expect(response?.status()).toBe(200);
    await expect(page.locator('.qb-chapter-head h1')).toContainText('Simulation');
    await expect(page.locator('[data-name="outputs-container"]').first()).toContainText('mean 0.5');
    const plot = page.locator('[data-name="outputs-container"] img').first();
    await expect(plot).toBeVisible();
    await expect(page.locator('figure#fig-sim img')).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe('colour scheme', () => {
  test('light by default, even when the OS prefers dark', async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: 'dark' });
    const page = await ctx.newPage();
    await page.goto('/ch-one/');
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    await ctx.close();
  });

  test("the reader's choice wins, and hydrates cleanly", async ({ browser }) => {
    const ctx = await browser.newContext();
    await ctx.addInitScript(() => localStorage.setItem('myst:theme', 'dark'));
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await page.getByRole('button', { name: 'Toggle dark mode' }).click();
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    await expect(page.locator('html')).toHaveAttribute('data-color-scheme', 'light');
    // The choice under upstream's key, and nothing else.
    expect(await storage(page)).toEqual({ 'myst:theme': 'light' });
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test("a myst:theme stored by upstream's toggle is the reader's choice, and wins over the default", async ({
    browser,
  }) => {
    // As a reader of a lecture site on the same origin, whose theme runs
    // upstream's code, left it (#373). The OS agrees with the book's default,
    // so only the stored choice can make the page dark.
    const ctx = await browser.newContext({ colorScheme: 'light' });
    await ctx.addInitScript(() => {
      if (!sessionStorage.getItem('seeded')) {
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem('myst:theme', 'dark');
      }
    });
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await expect(page.locator('html')).toHaveAttribute('data-color-scheme', 'dark');
    // A new choice with the toggle replaces it, and the next page keeps it.
    await page.getByRole('button', { name: 'Toggle dark mode' }).click();
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    expect(await storage(page)).toEqual({ 'myst:theme': 'light' });
    await page.goto('/ch-two/');
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('with the inline loader not run, the page takes its scheme when it hydrates', async ({ browser }) => {
    // As where a content security policy refuses inline scripts: the loader's
    // element is there, but it does nothing, so the page arrives with no
    // scheme on <html>, and Document puts it there.
    const ctx = await browser.newContext({ colorScheme: 'light' });
    await ctx.addInitScript(() => localStorage.setItem('myst:theme', 'dark'));
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    let disabled = 0;
    await page.route('**/ch-one/', async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace(
        '<script>(function(){var d=document.documentElement',
        () => {
          disabled++;
          return '<script>if(0)(function(){var d=document.documentElement';
        },
      );
      await route.fulfill({ response, body });
    });
    await page.goto('/ch-one/');
    expect(disabled).toBe(1);
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await expect(page.locator('html')).toHaveAttribute('data-color-scheme', 'dark');
    await page.getByRole('button', { name: 'Toggle dark mode' }).click();
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('a myst:theme that is not light or dark is no choice: the default applies', async ({ browser }) => {
    // Auto is stored as no value, so not even `auto` counts.
    const ctx = await browser.newContext({ colorScheme: 'dark' });
    await ctx.addInitScript(() => localStorage.setItem('myst:theme', 'auto'));
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    await expect(page.locator('html')).toHaveAttribute('data-color-scheme', 'light');
    expect(errors).toEqual([]);
    await ctx.close();
  });

  for (const [name, setup, scheme] of [
    ['no choice', () => {}, 'light'],
    ['a choice of dark', () => localStorage.setItem('myst:theme', 'dark'), 'dark'],
    [
      'storage blocked',
      () =>
        Object.defineProperty(window, 'localStorage', {
          get() {
            throw new DOMException('storage is blocked', 'SecurityError');
          },
        }),
      'light',
    ],
  ] as const) {
    test(`no flash: the scheme is on <html> before first paint, and stays (${name})`, async ({ browser }) => {
      const ctx = await browser.newContext({ colorScheme: 'dark' });
      await ctx.addInitScript(setup);
      // Every change to <html>'s class, with when it happened.
      await ctx.addInitScript(() => {
        const log: { t: number; cls: string }[] = [];
        (window as any).__schemeLog = log;
        new MutationObserver((records) => {
          for (const r of records) {
            if (r.target === document.documentElement) {
              log.push({ t: performance.now(), cls: document.documentElement.className });
            }
          }
        }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
      });
      const page = await ctx.newPage();
      const errors = watchErrors(page);
      await page.goto('/ch-one/', { waitUntil: 'networkidle' });
      const { log, paint } = await page.evaluate(() => ({
        log: (window as any).__schemeLog as { t: number; cls: string }[],
        paint: performance.getEntriesByType('paint').find((e) => e.name === 'first-paint')?.startTime,
      }));
      // Set by the loader before the first paint, and never changed after:
      // hydration agrees with it.
      expect(log.map((e) => e.cls)).toEqual([scheme]);
      expect(paint).toBeDefined();
      expect(log[0].t).toBeLessThan(paint!);
      expect(errors).toEqual([]);
      await ctx.close();
    });
  }
});

/** Everything in storage: the reader's choice under `myst:theme`, and nothing else. */
function storage(page: Page) {
  return page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])));
}

test.describe('masthead search', () => {
  /** A computed style of the first match. */
  const css = (page: Page, selector: string, prop: string) =>
    page.locator(selector).first().evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);
  /** A theme token's computed value, as a colour the browser reports. */
  const token = (page: Page, name: string) =>
    page.evaluate((n) => {
      const probe = document.createElement('span');
      probe.style.color = `var(${n})`;
      document.body.appendChild(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    }, name);
  const trigger = '.qb-masthead__search .myst-search-bar';

  test('a field with the shortcut hint on a wide screen, and Ctrl K opens the dialog', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    await hydrated(page);
    const field = page.locator(trigger);
    const key = field.locator('.myst-search-bar__key');
    // As chapter.html draws `.masthead__search`: 34px high, at least 180px
    // wide, the word "Search" and a key hint. The hint is the shortcut that
    // opens the dialog, Ctrl K off a Mac (this runner).
    await expect(field).toBeVisible();
    await expect(field.locator('.myst-search-bar__label')).toHaveText('Search');
    await expect(key).toBeVisible();
    await expect(key.locator('.hide-mac')).toHaveText('Ctrl K');
    await expect(key.locator('.hide-mac')).toBeVisible();
    await expect(key.locator('.show-mac')).toBeHidden();
    const box = (await field.boundingBox())!;
    expect(box.height).toBe(34);
    expect(box.width).toBeGreaterThanOrEqual(180);
    expect(await css(page, trigger, 'font-size')).toBe('13px');
    // The label and the key in `muted`: `faint` is under AA for text.
    expect(await css(page, `${trigger} .myst-search-bar__label`, 'color')).toBe(await token(page, '--qb-muted'));
    expect(await css(page, `${trigger} .myst-search-bar__key`, 'color')).toBe(await token(page, '--qb-muted'));
    await expect(field).toHaveAttribute('aria-label', 'Search');
    // Set once the trigger has mounted, as the platform is then known.
    await expect(field).toHaveAttribute('aria-keyshortcuts', 'Control+K');

    // Ctrl K opens the dialog, with the input focused.
    const dialog = page.locator('.myst-search-dialog');
    const input = dialog.locator('.myst-search-input');
    await page.keyboard.press('Control+k');
    await expect(dialog).toBeVisible();
    await expect(input).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    // The field opens it too.
    await field.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    // `/` is not a shortcut: a single key would need a setting to turn it
    // off (WCAG 2.1.4).
    await page.locator('body').press('/');
    await page.waitForTimeout(300);
    await expect(dialog).toBeHidden();

    // No "Search" tooltip under a field that already says "Search", so the
    // button's name is not repeated as its description.
    await page.mouse.move(0, 400);
    await field.hover();
    await page.waitForTimeout(1200);
    await expect(page.getByRole('tooltip')).toHaveCount(0);
    await expect(field).not.toHaveAttribute('aria-describedby', /.+/);
    expect(errors).toEqual([]);
  });

  test('on a Mac the hint is ⌘K from the first paint, and ⌘K opens the dialog', async ({ browser }) => {
    const ctx = await browser.newContext();
    await ctx.addInitScript(() =>
      Object.defineProperty(Navigator.prototype, 'userAgentData', {
        configurable: true,
        get: () => ({ platform: 'macOS' }),
      }),
    );
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    const key = page.locator(`${trigger} .myst-search-bar__key`);

    // Before hydration (the app's scripts blocked): the inline script has
    // already swapped the server's "Ctrl K" for "⌘K".
    await page.route(/\.js(\?|$)/, (route) => route.abort());
    await page.goto('/ch-one/');
    // Not hydrated: the attribute is set only after mount.
    await expect(page.locator(trigger)).not.toHaveAttribute('aria-keyshortcuts', /.+/);
    await expect(key.locator('.show-mac')).toHaveText('⌘K');
    await expect(key.locator('.show-mac')).toBeVisible();
    await expect(key.locator('.hide-mac')).toBeHidden();
    await page.unroute(/\.js(\?|$)/);

    // Hydrated, it stays so, without a hydration error.
    await page.goto('/ch-one/');
    await hydrated(page);
    const field = page.locator(trigger);
    await expect(field).toHaveAttribute('aria-keyshortcuts', 'Meta+K');
    await expect(key.locator('.show-mac')).toBeVisible();
    await expect(key.locator('.hide-mac')).toBeHidden();
    const dialog = page.locator('.myst-search-dialog');
    await page.keyboard.press('Meta+k');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    expect(errors).toEqual([]);
    await ctx.close();
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`the label passes WCAG AA at rest and hovered (${scheme})`, async ({ browser }) => {
      const ctx = await browser.newContext();
      await ctx.addInitScript((s) => localStorage.setItem('myst:theme', s), scheme);
      const page = await ctx.newPage();
      await page.goto('/ch-one/');
      await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${scheme}\\b`));
      /** The label's contrast on the field's ground, as WCAG computes it. */
      const ratio = () =>
        page.locator(trigger).evaluate((field) => {
          const label = field.querySelector('.myst-search-bar__label')!;
          const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
          const lum = (c: string) => {
            const [r, g, b] = rgb(c).map((v) => {
              const s = v / 255;
              return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
          };
          const [hi, lo] = [lum(getComputedStyle(label).color), lum(getComputedStyle(field).backgroundColor)].sort(
            (x, y) => y - x,
          );
          return (hi + 0.05) / (lo + 0.05);
        });
      expect(await ratio()).toBeGreaterThanOrEqual(4.5);
      const rest = await css(page, trigger, 'background-color');
      await page.locator(trigger).hover();
      // Hovered, the ground darkens to `paper-3` and the label to `ink-soft`.
      await expect.poll(() => css(page, trigger, 'background-color')).not.toBe(rest);
      expect(await css(page, trigger, 'background-color')).toBe(await token(page, '--qb-paper-3'));
      expect(await css(page, `${trigger} .myst-search-bar__label`, 'color')).toBe(await token(page, '--qb-ink-soft'));
      expect(await ratio()).toBeGreaterThanOrEqual(4.5);
      await ctx.close();
    });
  }

  test('below 980px the field falls back to the masthead icon', async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize({ width: 900, height: 900 });
    await page.goto('/ch-one/');
    await hydrated(page);
    const icon = page.locator(trigger);
    await expect(icon).toBeVisible();
    await expect(icon.locator('.myst-search-bar__label')).toBeHidden();
    await expect(icon.locator('.myst-search-bar__key')).toBeHidden();
    const box = (await icon.boundingBox())!;
    expect(box.width).toBe(34);
    expect(box.height).toBe(34);
    // The same size and ground as the theme toggle.
    expect(await css(page, trigger, 'background-color')).toBe(
      await css(page, '.qb-masthead button.qb-icon', 'background-color'),
    );
    const dialog = page.locator('.myst-search-dialog');
    await expect(async () => {
      await icon.click();
      await expect(dialog).toBeVisible({ timeout: 500 });
    }).toPass();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    // With its label hidden, the icon keeps the "Search" tooltip.
    await page.mouse.move(0, 400);
    await icon.hover();
    await expect(page.getByRole('tooltip')).toHaveText('Search');
    // And on a phone.
    await page.setViewportSize({ width: 390, height: 800 });
    await expect(icon).toBeVisible();
    expect((await icon.boundingBox())!.width).toBe(34);
    expect(errors).toEqual([]);
  });

  test('a long breadcrumb ends in an ellipsis instead of running over the field', async ({ page }) => {
    // 1000px: the field is drawn (from 980px), and a book's titles are longer
    // than the fixture's. These are Economic Networks' chapter 4 and section
    // 4.1, which ran over each other and over the field from 980px to about
    // 1130px.
    await page.setViewportSize({ width: 1000, height: 900 });
    await page.goto('/ch-one/');
    await expect(page.locator('.qb-crumb--sec')).toBeVisible();
    await page.evaluate(() => {
      const label = (crumb: string, text: string) => {
        document.querySelector(`.qb-crumb--${crumb} .qb-crumb__lbl`)!.textContent = text;
      };
      label('chap', 'Markov Chains and Networks');
      label('sec', 'Markov Chains as Digraphs');
    });
    const boxes = await page.evaluate(() => {
      const right = (el: Element) => el.getBoundingClientRect().right;
      const left = (el: Element) => el.getBoundingClientRect().left;
      const crumbs = [...document.querySelectorAll('.qb-crumb')].map((c) => c.querySelector('.qb-crumb__btn')!);
      const field = document.querySelector('.qb-masthead__search .myst-search-bar')!;
      return {
        gaps: crumbs.slice(1).map((c, i) => left(c) - right(crumbs[i])),
        toField: left(field) - right(crumbs[crumbs.length - 1]),
        truncated: crumbs.map((c) => {
          const l = c.querySelector('.qb-crumb__lbl')!;
          return l.scrollWidth > l.clientWidth;
        }),
      };
    });
    for (const gap of boxes.gaps) expect(gap).toBeGreaterThanOrEqual(0);
    expect(boxes.toField).toBeGreaterThanOrEqual(0);
    // The chapter and section labels are cut short; the part's is whole.
    expect(boxes.truncated).toEqual([false, true, true]);
  });
});

/**
 * The masthead between a phone and a wide screen. The fixture puts there
 * everything a book can: the burger, the title, the breadcrumb, search, the
 * PDF menu (two PDFs), Cite, the Code menu (a `code` part) and the theme
 * toggle. From 600px, where the icons come out of the drawer, to the end of
 * the widths where Economic Networks' crumbs once ran over the search field,
 * and at each edge where the masthead changes (640px: the title and the
 * section crumb go; 900px: the part crumb; 980px: the search field), they sit
 * in one row in the masthead and inside the screen, none over the next, each
 * crumb's caret inside its button, and the page does not scroll sideways.
 * With the fixture's chapter titles, and with Economic Networks' longer ones.
 */
test.describe('the masthead from 600px to a wide screen', () => {
  const WIDTHS = [600, 640, 641, 700, 760, 800, 900, 901, 979, 980, 1000, 1130];

  /**
   * The masthead's visible controls in order, each with its box; the
   * breadcrumb by its buttons, each with its caret's right edge (`caret`),
   * since a squeezed button keeps its box in its slot while what it holds
   * can run out of it, over the separator and the next crumb.
   */
  const layout = (page: Page) =>
    page.evaluate(() => {
      const bar = document.querySelector('.qb-masthead')!;
      const shown = (el: Element) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
      };
      const boxes: { name: string; left: number; right: number; top: number; bottom: number; caret?: number }[] = [];
      const add = (name: string, el: Element, caret?: Element | null) => {
        const r = el.getBoundingClientRect();
        const c = caret?.getBoundingClientRect().right;
        boxes.push({ name, left: r.left, right: r.right, top: r.top, bottom: r.bottom, caret: c });
      };
      for (const el of Array.from(bar.children)) {
        if (el.classList.contains('qb-masthead__spacer') || !shown(el)) continue;
        if (el.classList.contains('qb-crumbs')) {
          for (const crumb of Array.from(el.querySelectorAll('.qb-crumb'))) {
            const button = crumb.querySelector('.qb-crumb__btn');
            if (!button || !shown(button)) continue;
            add(`crumb ${crumb.className.match(/qb-crumb--(\w+)/)?.[1]}`, button, button.querySelector('.qb-crumb__car'));
          }
        } else if (el.classList.contains('qb-burger')) add('burger', el);
        else if (el.classList.contains('qb-masthead__title')) add('title', el);
        else if (el.classList.contains('qb-masthead__search')) add('search', el);
        // The icons and the toggle, by their tooltips.
        else add(el.getAttribute('title') ?? el.querySelector('[title]')?.getAttribute('title') ?? el.className, el);
      }
      const r = bar.getBoundingClientRect();
      return { boxes, top: r.top, bottom: r.bottom, sideways: document.documentElement.scrollWidth > innerWidth };
    });

  /** The crumbs a width shows: the part's goes at 900px, the section's at 640px. */
  const crumbs = (width: number) =>
    width > 900 ? ['crumb part', 'crumb chap', 'crumb sec'] : width > 640 ? ['crumb chap', 'crumb sec'] : ['crumb chap'];

  for (const titles of ["the fixture's titles", "Economic Networks' titles"]) {
    test(`one row, inside the screen, none over the next: ${titles}`, async ({ page }) => {
      const errors = watchErrors(page);
      await page.setViewportSize({ width: 1130, height: 900 });
      await page.goto('/ch-one/');
      await hydrated(page);
      await expect(page.locator('.qb-crumb--sec')).toBeVisible();
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      expect(errors).toEqual([]);
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        if (titles !== "the fixture's titles") {
          // Chapter 4 and section 4.1, as in the ellipsis test above.
          await page.evaluate(() => {
            const label = (crumb: string, text: string) => {
              document.querySelector(`.qb-crumb--${crumb} .qb-crumb__lbl`)!.textContent = text;
            };
            label('chap', 'Markov Chains and Networks');
            label('sec', 'Markov Chains as Digraphs');
          });
        }
        const at = `at ${width}px`;
        const { boxes, top, bottom, sideways } = await layout(page);
        expect(sideways, at).toBe(false);
        // Everything is there: only the title and the crumbs give way, at their widths.
        expect(
          boxes.map((b) => b.name),
          at,
        ).toEqual([
          'burger',
          ...(width > 640 ? ['title'] : []),
          ...crumbs(width),
          'search',
          'Download PDF',
          'Cite this book',
          'Code',
          'Toggle dark mode',
        ]);
        for (const b of boxes) {
          expect(b.left, `${b.name} ${at}`).toBeGreaterThanOrEqual(0);
          expect(b.right, `${b.name} ${at}`).toBeLessThanOrEqual(width);
          expect(b.top, `${b.name} ${at}`).toBeGreaterThanOrEqual(top);
          expect(b.bottom, `${b.name} ${at}`).toBeLessThanOrEqual(bottom);
          if (b.name.startsWith('crumb')) expect(b.caret, `${b.name}'s caret ${at}`).toBeLessThanOrEqual(b.right + 0.5);
        }
        // Half a pixel for sub-pixel layout.
        for (let i = 1; i < boxes.length; i++) {
          expect(boxes[i].left, `${boxes[i].name} after ${boxes[i - 1].name} ${at}`).toBeGreaterThanOrEqual(
            boxes[i - 1].right - 0.5,
          );
        }
      }
      expect(errors).toEqual([]);
    });
  }
});

/**
 * The book's PDF and its source (`downloads` and `github` in myst.yml) on
 * every page, not only on the cover: two icons in the masthead, before the
 * theme toggle, each with a tooltip and a name; below 600px links in the
 * drawer, under its contents link, instead. The fixture has two PDFs, so the
 * PDF icon opens a menu of them ("the PDF menu", below); a book with one has
 * a direct link, which is `bookPdfs`' unit test (tests/unit), as is a book
 * with none. On NO_CODE_SITE, the fixture without its `code` part: a book
 * with one has the Code menu in place of the source ("the Code menu").
 */
test.describe("the book's PDF and source", () => {
  test.use({ baseURL: NO_CODE_SITE });
  const SOURCE = 'https://github.com/QuantEcon/quantecon-theme.mystmd';
  /** The PDF menu's button in a part of the page, by its accessible name. */
  const pdfIn = (scope: Locator) => scope.getByRole('button', { name: 'Download PDF', exact: true });
  /** The source link in a part of the page: it opens in a new tab, and its name says so. */
  const sourceIn = (scope: Locator) => scope.getByRole('link', { name: 'Source (opens in a new tab)', exact: true });
  /** A computed style of an element. */
  const style = (l: Locator, prop: string) => l.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);

  test('a chapter: the masthead has the PDF menu and the source, before the theme toggle', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    await hydrated(page);
    const bar = page.locator('.qb-masthead');
    const pdf = pdfIn(bar);
    const source = sourceIn(bar);
    const toggle = bar.getByRole('button', { name: 'Toggle dark mode' });

    // The PDF icon is a disclosure button with a chevron, closed.
    await expect(pdf).toBeVisible();
    await expect(pdf).toHaveAttribute('title', 'Download PDF');
    await expect(pdf).toHaveAttribute('aria-expanded', 'false');
    await expect(pdf.locator('.qb-disclosure__chevron')).toBeVisible();
    // The source leaves the book: a new tab.
    await expect(source).toBeVisible();
    await expect(source).toHaveAttribute('href', SOURCE);
    await expect(source).toHaveAttribute('target', '_blank');
    await expect(source).toHaveAttribute('rel', /\bnoreferrer\b/);
    await expect(source).toHaveAttribute('title', 'Source');

    // The toggle's 34px height, ground and colour, in the order PDF, source,
    // toggle, at the masthead's right. The PDF menu's icon is wider by its
    // chevron; the source is the toggle's 34px square.
    const boxes = await Promise.all([pdf, source, toggle].map(async (l) => (await l.boundingBox())!));
    for (const box of boxes) expect(box.height).toBe(34);
    expect(boxes[0].width).toBeGreaterThan(34);
    expect(boxes[1].width).toBe(34);
    expect(boxes[0].x).toBeLessThan(boxes[1].x);
    expect(boxes[1].x).toBeLessThan(boxes[2].x);
    for (const prop of ['background-color', 'color', 'border-top-color']) {
      expect(await style(pdf, prop), prop).toBe(await style(toggle, prop));
      expect(await style(source, prop), prop).toBe(await style(toggle, prop));
    }

    // The keyboard reaches both after search, the Cite icon between them
    // (tests/e2e/cite.spec.ts), and then the toggle, each with the focus
    // ring; the closed menus' contents are not in the way.
    await bar.locator('.qb-masthead__search .myst-search-bar').focus();
    const cite = bar.getByRole('button', { name: 'Cite this book', exact: true });
    for (const control of [pdf, cite, source, toggle]) {
      await page.keyboard.press('Tab');
      await expect(control).toBeFocused();
      expect(await style(control, 'outline-style')).toBe('solid');
    }

    // At this width the drawer does not repeat them.
    await page.locator('.qb-burger').click();
    const drawer = page.locator('#qb-drawer');
    await expect(drawer).toHaveAttribute('data-open', '');
    for (const link of await drawer.locator('a[download]').all()) await expect(link).toBeHidden();
    await expect(sourceIn(drawer)).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("the cover: the masthead's menu lists the PDFs its button's does, and the same source", async ({ page }) => {
    await page.goto('/');
    await hydrated(page);
    const bar = page.locator('.qb-masthead');
    const actions = page.locator('.qb-hero__actions');
    const hrefs = async (scope: Locator) => {
      await pdfIn(scope).click();
      // The PDF menu's panel, by its button: the Cite menu has one too.
      const panel = page.locator(`#${await pdfIn(scope).getAttribute('aria-controls')}`);
      await expect(panel).toBeVisible();
      const list = await panel.locator('a[download]').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
      await page.keyboard.press('Escape');
      await expect(panel).toBeHidden();
      return list;
    };
    const cover = await hrefs(actions);
    expect(cover).toHaveLength(2);
    expect(await hrefs(bar)).toEqual(cover);
    await expect(sourceIn(bar)).toHaveAttribute('href', SOURCE);
    // The cover's Source button opens a new tab too, and says so.
    await expect(sourceIn(actions)).toHaveAttribute('href', SOURCE);
    await expect(sourceIn(actions)).toHaveAttribute('target', '_blank');
  });

  test('below 600px they leave the masthead for the drawer, under its contents link', async ({ page }) => {
    const errors = watchErrors(page);
    // At 600px the masthead still has them.
    await page.setViewportSize({ width: 600, height: 800 });
    await page.goto('/ch-one/');
    await hydrated(page);
    const bar = page.locator('.qb-masthead');
    await expect(pdfIn(bar)).toBeVisible();
    await expect(sourceIn(bar)).toBeVisible();

    // On a phone, only search and the toggle stay at the masthead's right.
    await page.setViewportSize({ width: 390, height: 800 });
    await expect(pdfIn(bar)).toBeHidden();
    await expect(bar.locator(`a[href="${SOURCE}"]`)).toBeHidden();
    await expect(bar.getByRole('button', { name: 'Toggle dark mode' })).toBeVisible();

    await page.locator('.qb-burger').click();
    const drawer = page.locator('#qb-drawer');
    await expect(drawer).toHaveAttribute('data-open', '');
    const contents = drawer.locator('a.qb-drawer__contents');
    // Each PDF on its own line, its title and its language tag: none hides
    // behind a second tap.
    const pdfs = drawer.locator('a.qb-drawer__pdf');
    await expect(pdfs).toHaveCount(2);
    const [en, zh] = [pdfs.nth(0), pdfs.nth(1)];
    const source = sourceIn(drawer);
    await expect(en).toBeVisible();
    await expect(en).toHaveAttribute('href', /\/fixture-book-[0-9a-f]+\.pdf$/);
    await expect(en).toHaveAttribute('download', 'fixture-book.pdf');
    await expect(en).toHaveAttribute('lang', 'en');
    await expect(en.locator('.qb-drawer__pdf-title')).toHaveText('PDF edition');
    // Its name says what it does, whatever the title says.
    await expect(en).toHaveAccessibleName(/^Download PDF: PDF edition/);
    await expect(en.locator('.qb-chip')).toHaveText('EN');
    await expect(zh).toBeVisible();
    await expect(zh).toHaveAttribute('href', /\/fixture-book-zh-[0-9a-f]+\.pdf$/);
    await expect(zh).toHaveAttribute('download', 'fixture-book-zh.pdf');
    await expect(zh).toHaveAttribute('lang', 'zh');
    await expect(zh.locator('.qb-drawer__pdf-title')).toHaveText('中文版 PDF');
    await expect(zh).toHaveAccessibleName(/^Download PDF: 中文版 PDF/);
    await expect(zh.locator('.qb-chip')).toHaveText('中文');
    // The tag at the row's end, after the title.
    for (const row of [en, zh]) {
      const title = (await row.locator('.qb-drawer__pdf-title').boundingBox())!;
      const chip = (await row.locator('.qb-chip').boundingBox())!;
      expect(chip.x).toBeGreaterThan(title.x + title.width);
    }
    await expect(source).toBeVisible();
    await expect(source).toHaveAttribute('href', SOURCE);
    await expect(source).toHaveAttribute('target', '_blank');
    expect((await source.locator('.sr-only').boundingBox())?.width ?? 0).toBeLessThanOrEqual(1);

    // Under the contents link and above the parts, in the drawer's link style.
    const first = drawer.locator('.qb-drawer__group .qb-drawer__link').first();
    const ys = await Promise.all([contents, en, zh, source, first].map(async (l) => (await l.boundingBox())!.y));
    expect(ys).toEqual([...ys].sort((a, b) => a - b));
    for (const prop of ['font-size', 'color']) expect(await style(en, prop), prop).toBe(await style(first, prop));

    // The keyboard reaches them after the contents link.
    await contents.focus();
    await page.keyboard.press('Tab');
    await expect(en).toBeFocused();
    // A PDF downloads under its own name, and the page stays as it was: the
    // drawer open, the focus on the link.
    const [download] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
    expect(download.suggestedFilename()).toBe('fixture-book.pdf');
    await expect(drawer).toHaveAttribute('data-open', '');
    await expect(en).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(zh).toBeFocused();
    // Then "Cite this book" (tests/e2e/cite.spec.ts), and the source.
    await page.keyboard.press('Tab');
    await expect(drawer.getByRole('button', { name: 'Cite this book', exact: true })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(source).toBeFocused();
    expect(errors).toEqual([]);
  });

  test('in a right-to-left edition the masthead mirrors and keeps the order', async ({ page }) => {
    await page.goto('/ch-one/');
    await hydrated(page);
    // As `htmlDir` sets it for an RTL edition (app/root.tsx).
    await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
    const bar = page.locator('.qb-masthead');
    const xs = await Promise.all(
      [pdfIn(bar), sourceIn(bar), bar.getByRole('button', { name: 'Toggle dark mode' })].map(
        async (l) => (await l.boundingBox())!.x,
      ),
    );
    // Read from the right: PDF, source, then the toggle at the far left.
    expect(xs[0]).toBeGreaterThan(xs[1]);
    expect(xs[1]).toBeGreaterThan(xs[2]);
  });
});

/**
 * The PDF menu (app/components/PdfMenu.tsx, on the shared Disclosure): with
 * two or more PDFs, the cover's Download PDF button and the masthead's icon
 * open a list of them. A row shows the language tag from the file name (EN;
 * 中文 for `fixture-book-zh.pdf`), the download's title in that language,
 * and "PDF · <size>", the size read by a HEAD request the first time a menu
 * opens. A disclosure, not an ARIA menu: a button with `aria-expanded` and
 * `aria-controls`, and a panel of links.
 */
test.describe('the PDF menu', () => {
  const coverButton = (page: Page) =>
    page.locator('.qb-hero__actions').getByRole('button', { name: 'Download PDF', exact: true });
  const mastheadButton = (page: Page) =>
    page.locator('.qb-masthead').getByRole('button', { name: 'Download PDF', exact: true });
  /** The panel a disclosure button controls. */
  const panelOf = async (page: Page, button: Locator) => page.locator(`#${await button.getAttribute('aria-controls')}`);

  test('served closed, and closed once hydrated', async ({ page }) => {
    const errors = watchErrors(page);
    // As served: every PDF menu closed, its panel hidden, so the page the
    // server sends and the page React hydrates agree.
    const html = await (await page.request.get('/')).text();
    const triggers = [...html.matchAll(/<button[^>]*qb-disclosure__trigger[^>]*>/g)].map((m) => m[0]);
    expect(triggers.length).toBeGreaterThanOrEqual(2);
    for (const tag of triggers) {
      expect(tag).toContain('aria-expanded="false"');
      const id = /aria-controls="([^"]+)"/.exec(tag)![1];
      // A panel may carry more classes (the Code menu's `qb-code-panel`).
      expect(html).toMatch(new RegExp(`<div id="${id}" class="qb-disclosure__panel(?: [^"]*)?" hidden=""`));
    }
    await page.goto('/');
    await hydrated(page);
    for (const button of [coverButton(page), mastheadButton(page)]) {
      await expect(button).toHaveAttribute('aria-expanded', 'false');
      await expect(await panelOf(page, button)).toBeHidden();
    }
    expect(errors).toEqual([]);
  });

  test("the cover's Download PDF lists each PDF: its language, title and size", async ({ page }) => {
    const errors = watchErrors(page);
    const heads: string[] = [];
    page.on('request', (r) => {
      if (r.method() === 'HEAD' && /\.pdf$/.test(new URL(r.url()).pathname)) heads.push(r.url());
    });
    await page.goto('/');
    await hydrated(page);
    const button = coverButton(page);
    await expect(button.locator('.qb-disclosure__chevron')).toBeVisible();
    const panel = await panelOf(page, button);
    // Nothing is fetched until the menu opens.
    expect(heads).toEqual([]);
    // citation_pdf_url keeps the first PDF.
    await expect(page.locator('meta[name="citation_pdf_url"]')).toHaveAttribute(
      'content',
      /\/fixture-book-[0-9a-f]+\.pdf$/,
    );

    await button.click();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(panel).toBeVisible();
    // A disclosure of links, not an ARIA menu.
    await expect(page.locator('[role="menu"], [role="menuitem"]')).toHaveCount(0);
    const rows = panel.getByRole('link');
    await expect(rows).toHaveCount(2);
    const [en, zh] = [rows.nth(0), rows.nth(1)];
    await expect(en.locator('.qb-chip')).toHaveText('EN');
    await expect(en.locator('.qb-pdf-menu__title')).toHaveText('PDF edition');
    await expect(en).toHaveAttribute('lang', 'en');
    await expect(en).toHaveAttribute('download', 'fixture-book.pdf');
    await expect(zh.locator('.qb-chip')).toHaveText('中文');
    await expect(zh.locator('.qb-pdf-menu__title')).toHaveText('中文版 PDF');
    await expect(zh).toHaveAttribute('lang', 'zh');
    await expect(zh).toHaveAttribute('download', 'fixture-book-zh.pdf');

    // Each row's size is the file's, read once by a HEAD request; the site
    // serves each file as a PDF.
    for (const row of [en, zh]) {
      const href = (await row.getAttribute('href'))!;
      const file = await page.request.get(new URL(href, page.url()).href);
      expect(file.status()).toBe(200);
      const body = await file.body();
      expect(body.subarray(0, 5).toString()).toBe('%PDF-');
      await expect(row.locator('.qb-pdf-menu__meta')).toHaveText(`PDF · ${body.length} B`);
    }
    expect(heads).toHaveLength(2);
    // Opened again, here or in the masthead, the sizes are not read again.
    await page.keyboard.press('Escape');
    await button.click();
    await expect(panel).toBeVisible();
    await mastheadButton(page).click();
    await expect(panel).toBeHidden();
    await expect(await panelOf(page, mastheadButton(page))).toContainText('PDF · ');
    expect(heads).toHaveLength(2);
    expect(errors).toEqual([]);
  });

  test('Escape, a press outside and the focus moving on close it', async ({ page }) => {
    await page.goto('/');
    await hydrated(page);
    const button = coverButton(page);
    const panel = await panelOf(page, button);

    // Escape closes it, the focus back on the button.
    await button.click();
    await expect(panel).toBeVisible();
    await panel.getByRole('link').first().focus();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(button).toBeFocused();

    // An Escape something else has handled (a dialog, say) leaves it open.
    await button.click();
    await expect(panel).toBeVisible();
    await page.evaluate(() =>
      document.addEventListener('keydown', (e) => e.key === 'Escape' && e.preventDefault(), {
        capture: true,
        once: true,
      }),
    );
    await page.keyboard.press('Escape');
    await expect(panel).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();

    // A press outside closes it.
    await button.click();
    await expect(panel).toBeVisible();
    await page.locator('.qb-hero h1').click();
    await expect(panel).toBeHidden();

    // So does a press on a breadcrumb, whose click goes no further than its
    // own menu: the press is caught on its way down.
    await button.click();
    await expect(panel).toBeVisible();
    const crumb = page.locator('.qb-crumbs .qb-crumb__btn').first();
    await crumb.click();
    await expect(crumb).toHaveAttribute('aria-expanded', 'true');
    await expect(panel).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(crumb).toHaveAttribute('aria-expanded', 'false');

    // By keyboard: Enter opens it, Tab walks its rows, and the focus moving
    // past the last closes it.
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(panel).toBeVisible();
    const rows = panel.getByRole('link');
    await page.keyboard.press('Tab');
    await expect(rows.nth(0)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(rows.nth(1)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(panel).toBeHidden();
    // On to the cover's next menu button (Cite, then Code, in the fixture).
    const next = page.locator('.qb-hero__actions .qb-disclosure__trigger').nth(1);
    await expect(next).not.toHaveAttribute('aria-controls', (await button.getAttribute('aria-controls'))!);
    await expect(next).toBeFocused();

    // And Shift-Tab back past its button closes it too.
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(panel).toBeVisible();
    await page.keyboard.press('Shift+Tab');
    await expect(panel).toBeHidden();
    await expect(page.locator('.qb-hero__actions').getByRole('link', { name: 'Read online' })).toBeFocused();
  });

  test('a row downloads its file under its own name, and the menu closes', async ({ page }) => {
    await page.goto('/');
    await hydrated(page);
    const button = coverButton(page);
    const panel = await panelOf(page, button);
    await button.click();
    const zh = panel.getByRole('link').nth(1);
    const [download] = await Promise.all([page.waitForEvent('download'), zh.click()]);
    expect(download.suggestedFilename()).toBe('fixture-book-zh.pdf');
    await expect(panel).toBeHidden();
    await expect(button).toBeFocused();
  });

  test("one menu at a time: the cover's at its button's start, the masthead's at its end", async ({ page }) => {
    await page.goto('/');
    await hydrated(page);
    const cover = coverButton(page);
    const masthead = mastheadButton(page);
    const coverPanel = await panelOf(page, cover);
    const mastheadPanel = await panelOf(page, masthead);

    await cover.click();
    await expect(coverPanel).toBeVisible();
    let b = (await cover.boundingBox())!;
    let p = (await coverPanel.boundingBox())!;
    expect(Math.abs(p.x - b.x)).toBeLessThanOrEqual(1);
    expect(p.y).toBeGreaterThan(b.y + b.height);

    // Opening the masthead's closes the cover's. The click is dispatched,
    // with no press before it, so what closes the cover's is the rule that
    // one menu is open at a time, not the press outside.
    await masthead.dispatchEvent('click');
    await expect(mastheadPanel).toBeVisible();
    await expect(coverPanel).toBeHidden();
    await expect(cover).toHaveAttribute('aria-expanded', 'false');
    b = (await masthead.boundingBox())!;
    p = (await mastheadPanel.boundingBox())!;
    expect(Math.abs(p.x + p.width - (b.x + b.width))).toBeLessThanOrEqual(1);
    expect(p.y).toBeGreaterThan(b.y + b.height);
    // Drawn over the page, under the masthead.
    const hit = await page.evaluate(
      ([x, y]) => !!document.elementFromPoint(x, y)?.closest('.qb-disclosure__panel'),
      [p.x + p.width / 2, p.y + p.height / 2],
    );
    expect(hit).toBe(true);
  });

  test("on a phone the cover's menu stays inside the screen", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/');
    await hydrated(page);
    const button = coverButton(page);
    const panel = await panelOf(page, button);
    await button.click();
    await expect(panel).toBeVisible();
    const p = (await panel.boundingBox())!;
    expect(p.x).toBeGreaterThanOrEqual(11);
    expect(p.x + p.width).toBeLessThanOrEqual(390 - 11);
    // Its rows keep the 44px a finger needs.
    for (const row of await panel.getByRole('link').all()) {
      expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  });

  test("a panel that would cross the screen's edge is shifted back inside it", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/');
    await hydrated(page);
    // The cover's button, on a line of its own and moved 150px towards the
    // right edge, leaves its panel, at the button's start, too little room.
    await page.addStyleTag({
      content:
        '.qb-hero__actions { flex-direction: column; align-items: flex-start; } .qb-hero__actions .qb-disclosure { left: 150px; }',
    });
    const button = coverButton(page);
    const panel = await panelOf(page, button);
    await button.click();
    await expect(panel).toBeVisible();
    const width = await page.evaluate(() => document.documentElement.clientWidth);
    const b = (await button.boundingBox())!;
    const p = (await panel.boundingBox())!;
    expect(b.x + p.width).toBeGreaterThan(width - 12);
    // Shifted back: its end 12px clear of the edge, its start still on screen.
    expect(Math.abs(p.x + p.width - (width - 12))).toBeLessThanOrEqual(1);
    expect(p.x).toBeGreaterThanOrEqual(11);
    // With room again, it returns to its button's start.
    await page.setViewportSize({ width: 1360, height: 900 });
    await expect
      .poll(async () => Math.abs((await panel.boundingBox())!.x - (await button.boundingBox())!.x))
      .toBeLessThanOrEqual(1);
  });

  test('in a right-to-left edition the menus open to the other side', async ({ page }) => {
    await page.goto('/');
    await hydrated(page);
    await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
    // The cover's at its button's start, now its right edge.
    const cover = coverButton(page);
    const coverPanel = await panelOf(page, cover);
    await cover.click();
    await expect(coverPanel).toBeVisible();
    let b = (await cover.boundingBox())!;
    let p = (await coverPanel.boundingBox())!;
    expect(Math.abs(p.x + p.width - (b.x + b.width))).toBeLessThanOrEqual(1);
    // The masthead's at its end, now its left edge, and inside the screen.
    const masthead = mastheadButton(page);
    const mastheadPanel = await panelOf(page, masthead);
    await masthead.click();
    await expect(mastheadPanel).toBeVisible();
    b = (await masthead.boundingBox())!;
    p = (await mastheadPanel.boundingBox())!;
    expect(Math.abs(p.x - b.x)).toBeLessThanOrEqual(1);
    expect(p.x + p.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  });
});

/**
 * A book with one PDF (ONE_PDF_SITE: the fixture without its second PDF),
 * as every book was before the PDF menu: the cover's button, the masthead's
 * icon and, below 600px, the drawer's link download it straight away under
 * its own name, as in book-v0.1.2. No menu, no chevron, no size request.
 */
test.describe('a book with one PDF', () => {
  test.use({ baseURL: ONE_PDF_SITE });
  /** The PDF link in a part of the page, by its accessible name. */
  const pdfIn = (scope: Locator) => scope.getByRole('link', { name: 'Download PDF', exact: true });

  test('the cover and the masthead link the PDF, with no menu', async ({ page }) => {
    const errors = watchErrors(page);
    const heads: string[] = [];
    page.on('request', (r) => {
      if (r.method() === 'HEAD') heads.push(r.url());
    });
    await page.goto('/');
    await hydrated(page);
    const button = pdfIn(page.locator('.qb-hero__actions'));
    const icon = pdfIn(page.locator('.qb-masthead'));
    await expect(page.getByRole('button', { name: 'Download PDF' })).toHaveCount(0);
    await expect(page.locator('.qb-pdf-menu')).toHaveCount(0);

    // The cover's button and the masthead's icon link the same PDF, under
    // its own name; the icon is the toggle's 34px square, with one icon and
    // no chevron, and its tooltip.
    await expect(button).toHaveAttribute('href', /\/fixture-book-[0-9a-f]+\.pdf$/);
    await expect(button).toHaveAttribute('download', 'fixture-book.pdf');
    const href = (await button.getAttribute('href'))!;
    await expect(icon).toHaveAttribute('href', href);
    await expect(icon).toHaveAttribute('download', 'fixture-book.pdf');
    await expect(icon).toHaveAttribute('title', 'Download PDF');
    await expect(icon.locator('svg')).toHaveCount(1);
    await expect(button.locator('svg')).toHaveCount(1);
    const box = (await icon.boundingBox())!;
    expect(box.width).toBe(34);
    expect(box.height).toBe(34);
    const file = await page.request.get(new URL(href, page.url()).href);
    expect(file.status()).toBe(200);
    expect((await file.body()).subarray(0, 5).toString()).toBe('%PDF-');
    await expect(page.locator('meta[name="citation_pdf_url"]')).toHaveAttribute('content', /\/fixture-book-[0-9a-f]+\.pdf$/);

    // A press downloads it straight away.
    const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
    expect(download.suggestedFilename()).toBe('fixture-book.pdf');
    expect(heads).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('below 600px the drawer links it, as "Download PDF", under its contents link', async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/ch-one/');
    await hydrated(page);
    await expect(pdfIn(page.locator('.qb-masthead'))).toBeHidden();
    await page.locator('.qb-burger').click();
    const drawer = page.locator('#qb-drawer');
    await expect(drawer).toHaveAttribute('data-open', '');
    const pdf = pdfIn(drawer);
    await expect(pdf).toBeVisible();
    await expect(pdf).toHaveText('Download PDF');
    await expect(pdf).toHaveAttribute('download', 'fixture-book.pdf');
    await expect(drawer.locator('a[download]')).toHaveCount(1);
    await drawer.locator('a.qb-drawer__contents').focus();
    await page.keyboard.press('Tab');
    await expect(pdf).toBeFocused();
    const [download] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
    expect(download.suggestedFilename()).toBe('fixture-book.pdf');
    await expect(drawer).toHaveAttribute('data-open', '');
    await expect(pdf).toBeFocused();
    expect(errors).toEqual([]);
  });
});

/**
 * The colophon's credits, as the manual theme has them: "A theme by" and
 * QuantEcon's logo, one link to quantecon.org in a new tab, then "· Made with
 * MyST", a link to MyST's page for that credit, at the right of the book's
 * own text, their words on the text's first line; below 600px under the
 * text, at its left edge, with MyST's on a line of its own.
 */
test.describe("the colophon's credit", () => {
  /** The credit: "A theme by" and QuantEcon's logo, one link, by its accessible name. */
  const credit = (page: Page) =>
    page.getByRole('contentinfo').getByRole('link', { name: 'A theme by QuantEcon (opens in a new tab)', exact: true });
  /** MyST's credit, by its accessible name. */
  const myst = (page: Page) =>
    page.getByRole('contentinfo').getByRole('link', { name: 'Made with MyST (opens in a new tab)', exact: true });
  /** The four colours of QuantEcon's mark, left to right, as packages/common/logo.ts has them. */
  const BRAND = ['rgb(210, 86, 100)', 'rgb(255, 200, 54)', 'rgb(109, 174, 92)', 'rgb(22, 101, 173)'];
  /** A theme token's computed value, as a colour the browser reports. */
  const token = (page: Page, name: string) =>
    page.evaluate((n) => {
      const probe = document.createElement('span');
      probe.style.color = `var(${n})`;
      document.body.appendChild(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    }, name);

  for (const scheme of ['light', 'dark'] as const) {
    test(`A theme by and QuantEcon's logo link to quantecon.org in a new tab, in ${scheme}`, async ({ browser }) => {
      const ctx = await browser.newContext({ colorScheme: 'light' });
      await ctx.addInitScript((s) => localStorage.setItem('myst:theme', s), scheme);
      const page = await ctx.newPage();
      await page.goto('/ch-one/');
      await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${scheme}\\b`));
      const link = credit(page);
      await expect(link).toHaveCount(1);
      await expect(link).toHaveAttribute('href', 'https://quantecon.org');
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', /\bnoreferrer\b/);
      const words = link.locator('.qb-colophon__credit-words');
      await expect(words).toHaveText('A theme by');
      // The old label is gone, and the rest of the name is not shown.
      await expect(page.getByRole('contentinfo')).not.toContainText('QuantEcon Book Theme');
      const hidden = await link.locator('.sr-only').boundingBox();
      expect(hidden?.width ?? 0, 'the hidden part of the name takes no room').toBeLessThanOrEqual(1);

      // The whole logo, 22px tall, hidden from assistive technology; the bars
      // in the brand's colours and the wordmark in the words' muted colour,
      // both the ink colour under the pointer.
      const logo = link.locator('svg');
      await expect(logo).toHaveAttribute('aria-hidden', 'true');
      const box = (await logo.boundingBox())!;
      expect(box.height).toBeCloseTo(22, 0);
      expect(box.width).toBeCloseTo(123, 0);
      const fills = await logo.locator(':scope > g[fill]').evaluateAll((gs) => gs.map((g) => getComputedStyle(g).fill));
      expect(fills.slice(0, 4)).toEqual(BRAND);
      const wordmark = () => logo.locator(':scope > g').last().evaluate((g) => getComputedStyle(g).fill);
      const [muted, ink] = [await token(page, '--qb-muted'), await token(page, '--qb-ink')];
      expect(muted).not.toBe(ink);
      await expect(words).toHaveCSS('color', muted);
      expect(await wordmark()).toBe(muted);
      await link.hover();
      await expect.poll(wordmark).toBe(ink);
      await expect(words).toHaveCSS('color', ink);
      // A pointer target of 24px or more (WCAG 2.5.8).
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(24);

      // Then MyST's credit: plain text after a middot, a link to MyST's page
      // for it in a new tab, the words' muted colour and size, the ink colour
      // and an underline under the pointer, and no logo.
      const made = myst(page);
      await expect(made).toHaveCount(1);
      await expect(made).toHaveAttribute('href', 'https://mystmd.org/made-with-myst');
      await expect(made).toHaveAttribute('target', '_blank');
      await expect(made).toHaveAttribute('rel', /\bnoreferrer\b/);
      await expect(made.locator('svg, img')).toHaveCount(0);
      await expect(page.locator('.qb-colophon__sep')).toHaveText('·');
      await expect(page.locator('.qb-colophon__sep')).toHaveAttribute('aria-hidden', 'true');
      await expect(page.locator('.qb-colophon__sep')).toHaveCSS('color', await token(page, '--qb-faint'));
      await page.mouse.move(0, 0);
      await expect(made).toHaveCSS('color', muted);
      await expect(made).toHaveCSS('text-decoration-line', 'none');
      await expect(made).toHaveCSS('font-size', await words.evaluate((el) => getComputedStyle(el).fontSize));
      await made.hover();
      await expect(made).toHaveCSS('color', ink);
      await expect(made).toHaveCSS('text-decoration-line', 'underline');
      expect((await made.boundingBox())!.height).toBeGreaterThanOrEqual(24);
      expect((await made.locator('.sr-only').boundingBox())?.width ?? 0).toBeLessThanOrEqual(1);
      await ctx.close();
    });
  }

  for (const width of [1360, 660, 390]) {
    test(`the credit sits ${width < 720 ? 'under the text, at its left edge' : "at the right, its words on the text's first line"}, at ${width}px`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await ctx.newPage();
      await page.goto('/ch-one/');
      // The paragraph below is added to markup React owns, so only once the
      // page has hydrated: added before, it is gone when React takes over.
      await hydrated(page);
      const foot = page.getByRole('contentinfo');
      // A second, long paragraph, as a footer part might have, so the text
      // runs over several lines: centring the credit on it would then drop
      // its words below the first line, where the baseline keeps them level.
      await foot.locator('.qb-colophon__text').evaluate((el) => {
        const p = document.createElement('p');
        p.className = 'qb-test-long';
        p.textContent = 'Published by QuantEcon under a Creative Commons licence. '.repeat(6);
        el.appendChild(p);
      });
      await expect(foot.locator('.qb-colophon__text .qb-test-long')).toBeVisible();
      await expect.poll(async () => (await foot.locator('.qb-colophon__text').boundingBox())?.height ?? 0).toBeGreaterThan(60);
      const pad = await foot.evaluate((el) => parseFloat(getComputedStyle(el).paddingRight));
      const [box, made, credits, text, words, frame] = [
        (await credit(page).boundingBox())!,
        (await myst(page).boundingBox())!,
        (await foot.locator('.qb-colophon__credits').boundingBox())!,
        (await foot.locator('.qb-colophon__text').boundingBox())!,
        (await credit(page).locator('.qb-colophon__credit-words').boundingBox())!,
        (await foot.boundingBox())!,
      ];
      const firstLine = (await foot.locator('.qb-colophon__text p').first().boundingBox())!;
      if (width < 600) {
        expect(box.y).toBeGreaterThanOrEqual(text.y + text.height);
        expect(box.x).toBeCloseTo(text.x, 0);
        // MyST's credit on a line of its own, under the theme's, without the middot.
        expect(made.y).toBeGreaterThanOrEqual(box.y + box.height - 1);
        expect(made.x).toBeCloseTo(text.x, 0);
        await expect(foot.locator('.qb-colophon__sep')).toBeHidden();
      } else if (width < 720) {
        // Under the text, so the text keeps the colophon's width, and on one
        // line: the theme's credit, the middot, then MyST's, level.
        expect(box.y).toBeGreaterThanOrEqual(text.y + text.height);
        expect(box.x).toBeCloseTo(text.x, 0);
        expect(made.x).toBeGreaterThan(box.x + box.width);
        expect(Math.abs(made.y + made.height / 2 - (box.y + box.height / 2))).toBeLessThan(1);
        await expect(foot.locator('.qb-colophon__sep')).toBeVisible();
      } else {
        expect(credits.x).toBeGreaterThanOrEqual(text.x + text.width);
        // The theme's credit, then MyST's at the right edge, the two level.
        expect(made.x).toBeGreaterThan(box.x + box.width);
        expect(Math.abs(made.x + made.width - (frame.x + frame.width - pad))).toBeLessThan(1);
        expect(Math.abs(made.y + made.height / 2 - (box.y + box.height / 2))).toBeLessThan(1);
        await expect(foot.locator('.qb-colophon__sep')).toBeVisible();
        // The same font size and line height, so level tops mean one baseline.
        expect(Math.abs(words.y - firstLine.y)).toBeLessThan(2);
      }
      // Nothing scrolls sideways.
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await ctx.close();
    });
  }
});

/**
 * The `faint` grey is under AA for normal-size text (3.24:1 on the paper), so
 * text a reader has to read takes `muted`, and `faint` is left to decoration
 * and to large text, where AA asks 3:1 (QuantEcon/workspace-themes#48,
 * decided 2026-12-11).
 */
test.describe('the faint grey', () => {
  /** The computed colour of the first match, or of its `pseudo` element. */
  const colour = (page: Page, selector: string, pseudo?: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((el, p) => getComputedStyle(el, p ?? null).color, pseudo);
  /** A theme token's computed value, as a colour the browser reports. */
  const token = (page: Page, name: string) =>
    page.evaluate((n) => {
      const probe = document.createElement('span');
      probe.style.color = `var(${n})`;
      document.body.appendChild(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    }, name);

  test('labels and numbers a reader reads are muted', async ({ page }) => {
    await page.goto('/');
    const muted = await token(page, '--qb-muted');
    expect(await colour(page, '.qb-metastrip dt')).toBe(muted);

    await page.goto('/ch-one/');
    for (const selector of ['.qb-chap-nav__dir', '.qb-colophon__credit-words', '#qb-drawer .qb-kicker', '#qb-drawer li .qb-drawer__link .qb-num']) {
      expect(await colour(page, selector), selector).toBe(muted);
    }
    expect(await colour(page, '.qb-article ol > li', '::marker'), 'an ordered list number').toBe(muted);
  });

  test('decoration and the chapter numeral stay faint', async ({ page }) => {
    await page.goto('/ch-one/');
    const faint = await token(page, '--qb-faint');
    expect(faint).not.toBe(await token(page, '--qb-muted'));
    expect(await colour(page, '.qb-crumb__sep'), 'the breadcrumb separator').toBe(faint);
    // The fixture's chapters have no enumerator, so no opener draws its
    // numeral: a probe in the chapter head takes the rule instead. It stays
    // faint because it is large text, where AA asks 3:1 (faint is 3.24:1).
    const numeral = await page.locator('.qb-chapter-head').evaluate((head) => {
      const probe = document.createElement('div');
      probe.className = 'qb-ch-num';
      probe.textContent = '1';
      head.prepend(probe);
      const style = getComputedStyle(probe);
      const result = { color: style.color, size: parseFloat(style.fontSize) };
      probe.remove();
      return result;
    });
    expect(numeral.color, 'the opener numeral').toBe(faint);
    expect(numeral.size, 'the numeral is large text').toBeGreaterThanOrEqual(24);
  });
});

/**
 * The Code menu (app/components/CodeMenu.tsx, on the shared Disclosure): a
 * book with a `code` site part has a Code button on the cover and a `</>`
 * icon in the masthead in place of the Source button and the GitHub icon.
 * Each opens the part's links, then the website's source (`project.github`)
 * after a rule. A row has its icon by host in the accent (the source's
 * muted), its title over its description, inline code in the mono face, and
 * opens in a new tab. Below 600px the drawer lists the same links. The
 * fixture's part has two links (tests/fixture/myst.yml.in); NO_CODE_SITE, the
 * fixture without it, keeps book-v0.1.2's Source ("the book's PDF and
 * source").
 */
test.describe('the Code menu', () => {
  const NOTEBOOKS = 'https://github.com/QuantEcon/book-networks.companion/tree/main/ipynb';
  const PACKAGE = 'https://pypi.org/project/quantecon-book-networks/';
  const SOURCE = 'https://github.com/QuantEcon/quantecon-theme.mystmd';
  /** Each row: its title, link, description and icon (app/components/CodeMenu.tsx). */
  const ROWS = [
    {
      title: 'Jupyter notebooks',
      href: NOTEBOOKS,
      desc: 'The book’s code, on GitHub',
      icon: 'M4 4h16v16H4zM4 9h16M9 9v11',
    },
    {
      title: 'Python package',
      href: PACKAGE,
      desc: 'quantecon-book-networks',
      icon: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5',
    },
    {
      title: 'This website’s source',
      href: SOURCE,
      desc: 'quantecon-theme.mystmd, on GitHub',
      icon: 'M8 6l-6 6 6 6M16 6l6 6-6 6',
    },
  ];
  const coverButton = (page: Page) =>
    page.locator('.qb-hero__actions').getByRole('button', { name: 'Code', exact: true });
  const mastheadButton = (page: Page) =>
    page.locator('.qb-masthead').getByRole('button', { name: 'Code', exact: true });
  /** The panel a disclosure button controls. */
  const panelOf = async (page: Page, button: Locator) => page.locator(`#${await button.getAttribute('aria-controls')}`);
  /** A theme token's computed value, as a colour the browser reports. */
  const token = (page: Page, name: string) =>
    page.evaluate((n) => {
      const probe = document.createElement('span');
      probe.style.color = `var(${n})`;
      document.body.appendChild(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    }, name);
  /** A computed style of an element, or of its `pseudo` element. */
  const style = (l: Locator, prop: string, pseudo?: string) =>
    l.evaluate((el, [p, ps]) => getComputedStyle(el, ps ?? null).getPropertyValue(p!), [prop, pseudo] as const);

  /** The rows of an open panel are the part's links, then the source, each in a new tab. */
  async function expectRows(page: Page, panel: Locator) {
    const rows = panel.getByRole('link');
    await expect(rows).toHaveCount(ROWS.length);
    const blue = await token(page, '--qb-blue');
    const muted = await token(page, '--qb-muted');
    for (const [i, want] of ROWS.entries()) {
      const row = rows.nth(i);
      await expect(row).toHaveAttribute('href', want.href);
      await expect(row).toHaveAttribute('target', '_blank');
      await expect(row).toHaveAttribute('rel', /\bnoreferrer\b/);
      await expect(row.locator('.qb-code-menu__title')).toHaveText(want.title);
      await expect(row.locator('.qb-code-menu__desc')).toHaveText(want.desc);
      // Its name: the title, the description, and that it opens a new tab.
      await expect(row).toHaveAccessibleName(`${want.title} ${want.desc} (opens in a new tab)`);
      await expect(row.locator('svg path')).toHaveAttribute('d', want.icon);
      // The icon in the accent; the website's source's muted.
      expect(await style(row.locator('svg'), 'color'), want.title).toBe(i < 2 ? blue : muted);
      // A finger's 44px.
      expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    // The package's name is code, in the mono face.
    const code = rows.nth(1).locator('code');
    await expect(code).toHaveText('quantecon-book-networks');
    expect(await style(code, 'font-family')).toContain('IBM Plex Mono');
    expect(await style(rows.nth(0).locator('.qb-code-menu__desc'), 'font-family')).not.toContain('IBM Plex Mono');
    // A rule before the website's source, between the two groups.
    const source = panel.locator('li.qb-code-menu__source');
    await expect(source).toHaveCount(1);
    expect(await style(source, 'height', '::before')).toBe('1px');
    expect(await style(source, 'background-color', '::before')).toBe(await token(page, '--qb-rule'));
    // A disclosure of links, not an ARIA menu.
    await expect(page.locator('[role="menu"], [role="menuitem"]')).toHaveCount(0);
  }

  test('the cover and the masthead have Code in place of Source, after the PDF menu', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    await hydrated(page);
    const actions = page.locator('.qb-hero__actions');
    const bar = page.locator('.qb-masthead');
    // No Source button or GitHub icon: the website's source is the menu's last row.
    await expect(actions.getByRole('link', { name: /^Source/ })).toHaveCount(0);
    await expect(bar.getByRole('link', { name: /^Source/ })).toHaveCount(0);
    for (const link of await page
      .locator(`.qb-hero__actions a[href="${SOURCE}"], .qb-masthead a[href="${SOURCE}"]`)
      .all()) {
      await expect(link).toBeHidden();
    }

    // The cover's button: the `</>` icon, "Code" and a chevron, closed.
    const cover = coverButton(page);
    await expect(cover).toBeVisible();
    await expect(cover).toHaveText('Code');
    await expect(cover).toHaveAttribute('aria-expanded', 'false');
    await expect(cover.locator('svg:not(.qb-disclosure__chevron) path')).toHaveAttribute('d', ROWS[2].icon);
    await expect(cover.locator('.qb-disclosure__chevron')).toBeVisible();
    await expect(await panelOf(page, cover)).toBeHidden();
    // After Download PDF, in the cover buttons' style.
    const pdf = actions.getByRole('button', { name: 'Download PDF', exact: true });
    expect((await cover.boundingBox())!.x).toBeGreaterThan((await pdf.boundingBox())!.x);
    for (const prop of ['height', 'border-top-color', 'font-size']) {
      expect(await style(cover, prop), prop).toBe(await style(pdf, prop));
    }

    // The masthead's icon: `</>` and a chevron, its tooltip and name "Code",
    // after the PDF icon and before the theme toggle, the toggle's height.
    const icon = mastheadButton(page);
    await expect(icon).toBeVisible();
    await expect(icon).toHaveAttribute('title', 'Code');
    await expect(icon).toHaveAttribute('aria-expanded', 'false');
    await expect(icon.locator('.qb-disclosure__chevron')).toBeVisible();
    const toggle = bar.getByRole('button', { name: 'Toggle dark mode' });
    const boxes = await Promise.all(
      [bar.getByRole('button', { name: 'Download PDF', exact: true }), icon, toggle].map(
        async (l) => (await l.boundingBox())!,
      ),
    );
    expect(boxes[0].x).toBeLessThan(boxes[1].x);
    expect(boxes[1].x).toBeLessThan(boxes[2].x);
    expect(boxes[1].height).toBe(34);
    expect(boxes[1].width).toBe(boxes[0].width);
    // The keyboard reaches it just before the theme toggle, with the focus
    // ring (whatever sits between it and the PDF icon).
    await toggle.focus();
    await page.keyboard.press('Shift+Tab');
    await expect(icon).toBeFocused();
    expect(await style(icon, 'outline-style')).toBe('solid');
    expect(errors).toEqual([]);
  });

  test("the cover's Code lists the part's links, then the website's source", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    await hydrated(page);
    const button = coverButton(page);
    const panel = await panelOf(page, button);
    await button.click();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(panel).toBeVisible();
    await expectRows(page, panel);
    // 320px wide, at the button's start.
    const p = (await panel.boundingBox())!;
    const b = (await button.boundingBox())!;
    expect(p.width).toBe(320);
    expect(Math.abs(p.x - b.x)).toBeLessThanOrEqual(1);
    expect(p.y).toBeGreaterThan(b.y + b.height);
    expect(errors).toEqual([]);
  });

  test("a chapter's masthead icon opens the same menu, at its end", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    await hydrated(page);
    const button = mastheadButton(page);
    const panel = await panelOf(page, button);
    await button.click();
    await expect(panel).toBeVisible();
    await expectRows(page, panel);
    const p = (await panel.boundingBox())!;
    const b = (await button.boundingBox())!;
    expect(Math.abs(p.x + p.width - (b.x + b.width))).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test('by keyboard: Enter opens it, Tab walks its rows, Escape closes it', async ({ page }) => {
    await page.goto('/');
    await hydrated(page);
    for (const button of [coverButton(page), mastheadButton(page)]) {
      const panel = await panelOf(page, button);
      await button.focus();
      await page.keyboard.press('Enter');
      await expect(panel).toBeVisible();
      await expect(button).toHaveAttribute('aria-expanded', 'true');
      const rows = panel.getByRole('link');
      for (let i = 0; i < ROWS.length; i++) {
        await page.keyboard.press('Tab');
        await expect(rows.nth(i)).toBeFocused();
        expect(await style(rows.nth(i), 'outline-style')).toBe('solid');
      }
      // Escape closes it, the focus back on its button.
      await page.keyboard.press('Escape');
      await expect(panel).toBeHidden();
      await expect(button).toHaveAttribute('aria-expanded', 'false');
      await expect(button).toBeFocused();
    }
  });

  test('a row opens its link in a new tab, and the menu closes', async ({ page, context }) => {
    // Answer the links' sites here: the test reaches no other host.
    await context.route(/^https:\/\/(github\.com|pypi\.org)\//, (route) =>
      route.fulfill({ status: 200, contentType: 'text/html', body: '<title>stub</title>' }),
    );
    await page.goto('/');
    await hydrated(page);
    const button = coverButton(page);
    const panel = await panelOf(page, button);
    await button.click();
    const [tab] = await Promise.all([context.waitForEvent('page'), panel.getByRole('link').nth(1).click()]);
    await tab.waitForLoadState();
    expect(tab.url()).toBe(PACKAGE);
    await tab.close();
    await expect(panel).toBeHidden();
    await expect(button).toBeFocused();
    await expect(page).toHaveURL(/\/$/);
  });

  test('on a phone the drawer lists the links, and the menus stay inside the screen', async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/');
    await hydrated(page);
    // The cover's menu fits the screen.
    const button = coverButton(page);
    const panel = await panelOf(page, button);
    await button.click();
    await expect(panel).toBeVisible();
    const p = (await panel.boundingBox())!;
    expect(p.x).toBeGreaterThanOrEqual(11);
    expect(p.x + p.width).toBeLessThanOrEqual(390 - 11);
    await page.keyboard.press('Escape');

    // The masthead's icon gives way to the drawer, which lists the same
    // links under the PDFs, each in a new tab.
    await expect(mastheadButton(page)).toBeHidden();
    await page.locator('.qb-burger').click();
    const drawer = page.locator('#qb-drawer');
    await expect(drawer).toHaveAttribute('data-open', '');
    const links = drawer.locator('a.qb-drawer__code');
    await expect(links).toHaveCount(ROWS.length);
    for (const [i, want] of ROWS.entries()) {
      const link = links.nth(i);
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('href', want.href);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', /\bnoreferrer\b/);
      // The row shows the title; its name has the description too, as the
      // menu's has, in hidden text.
      await expect(link).toHaveAccessibleName(`${want.title} ${want.desc} (opens in a new tab)`);
      const hidden = link.locator('.sr-only');
      await expect(hidden).toHaveCount(2);
      for (const span of await hidden.all()) expect((await span.boundingBox())?.width ?? 0).toBeLessThanOrEqual(1);
      await expect(link.locator('svg path')).toHaveAttribute('d', want.icon);
    }
    await expect(drawer.getByRole('link', { name: /^Source/ })).toHaveCount(0);
    // Under the PDFs and above the parts.
    const pdfs = drawer.locator('a.qb-drawer__pdf');
    const first = drawer.locator('.qb-drawer__group .qb-drawer__link').first();
    const ys = await Promise.all(
      [pdfs.last(), links.first(), links.last(), first].map(async (l) => (await l.boundingBox())!.y),
    );
    expect(ys).toEqual([...ys].sort((a, b) => a - b));
    // The keyboard walks them in order.
    await links.first().focus();
    for (let i = 1; i < ROWS.length; i++) {
      await page.keyboard.press('Tab');
      await expect(links.nth(i)).toBeFocused();
    }
    expect(errors).toEqual([]);
  });

  test('in dark mode the panel takes the dark tokens', async ({ page }) => {
    await page.goto('/');
    await hydrated(page);
    const light = await token(page, '--qb-blue');
    await page.getByRole('button', { name: 'Toggle dark mode' }).click();
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    const button = coverButton(page);
    const panel = await panelOf(page, button);
    await button.click();
    await expect(panel).toBeVisible();
    // The dark paper, ink and accent, and the rows still read.
    expect(await style(panel, 'background-color')).toBe(await token(page, '--qb-paper'));
    const blue = await token(page, '--qb-blue');
    expect(blue).not.toBe(light);
    await expectRows(page, panel);
    const row = panel.getByRole('link').first();
    expect(await style(row.locator('.qb-code-menu__title'), 'color')).toBe(await token(page, '--qb-ink'));
    expect(await style(row.locator('.qb-code-menu__desc'), 'color')).toBe(await token(page, '--qb-muted'));
  });

  test('in a right-to-left edition the rows and the menus mirror', async ({ page }) => {
    await page.goto('/');
    await hydrated(page);
    await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
    const button = coverButton(page);
    const panel = await panelOf(page, button);
    await button.click();
    await expect(panel).toBeVisible();
    const p = (await panel.boundingBox())!;
    const b = (await button.boundingBox())!;
    expect(Math.abs(p.x + p.width - (b.x + b.width))).toBeLessThanOrEqual(1);
    // A row's icon at its right, the text to its left.
    const row = panel.getByRole('link').first();
    const icon = (await row.locator('svg').boundingBox())!;
    const title = (await row.locator('.qb-code-menu__title').boundingBox())!;
    expect(icon.x).toBeGreaterThan(title.x + title.width);
  });

  test("a book without a code part keeps book-v0.1.2's Source button, icon and drawer link", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(`${NO_CODE_SITE}/`);
    await hydrated(page);
    await expect(page.getByRole('button', { name: 'Code', exact: true })).toHaveCount(0);
    await expect(page.locator('.qb-code-menu, .qb-drawer__code')).toHaveCount(0);
    const source = page
      .locator('.qb-hero__actions')
      .getByRole('link', { name: 'Source (opens in a new tab)', exact: true });
    await expect(source).toHaveAttribute('href', SOURCE);
    await expect(source).toHaveAttribute('target', '_blank');
    await expect(source).toHaveAttribute('rel', /\bnoreferrer\b/);
    await expect(
      page.locator('.qb-masthead').getByRole('link', { name: 'Source (opens in a new tab)', exact: true }),
    ).toBeVisible();
    await page.setViewportSize({ width: 390, height: 800 });
    await page.locator('.qb-burger').click();
    const drawerSource = page
      .locator('#qb-drawer')
      .getByRole('link', { name: 'Source (opens in a new tab)', exact: true });
    await expect(drawerSource).toBeVisible();
    await expect(drawerSource).toHaveAttribute('href', SOURCE);
    await expect(drawerSource).toHaveAttribute('target', '_blank');
    await expect(drawerSource).toHaveAttribute('rel', /\bnoreferrer\b/);
    expect(errors).toEqual([]);
  });
});
