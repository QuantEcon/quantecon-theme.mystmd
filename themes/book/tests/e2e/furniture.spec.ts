import { test, expect, type Page, type Locator } from '@playwright/test';

/**
 * The reading furniture on the fixture book: admonitions, citations and the
 * references, cross-reference previews, footnotes, margin notes and the
 * search dialog. Each test checks the element is there, that the book's
 * rules (not upstream's) style it, that its hover card opens, and that the
 * page raises no errors.
 */

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

/** A computed style of the first match. */
function css(loc: Locator, prop: string) {
  return loc.first().evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);
}

/** A theme token's computed value, as a colour the browser reports. */
function token(page: Page, name: string) {
  return page.evaluate((n) => {
    const probe = document.createElement('span');
    probe.style.color = `var(${n})`;
    document.body.appendChild(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  }, name);
}

/** Hovers a trigger and returns the hover card that opens. */
async function openCard(page: Page, trigger: Locator) {
  await trigger.scrollIntoViewIfNeeded();
  await trigger.hover();
  const card = page.locator('.hover-card-content .hover-document');
  await expect(card).toBeVisible();
  return card;
}

test.describe('furniture', () => {
  test('admonitions: a hairline and an italic label in the kind’s hue, no fill', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/ch-two/');
    const kinds = ['note', 'tip', 'hint', 'important', 'seealso', 'attention', 'caution', 'warning', 'danger', 'error'];
    for (const kind of kinds) {
      await expect(page.locator(`.qb-article .myst-admonition-${kind}`).first()).toBeVisible();
    }
    const hues: Record<string, string> = {
      note: '--qb-c-theorem',
      tip: '--qb-c-example',
      important: '--qb-c-definition',
      warning: '--qb-c-remark',
      danger: '--qb-c-danger',
    };
    for (const [kind, hue] of Object.entries(hues)) {
      const box = page.locator(`.qb-article aside.myst-admonition-${kind}`);
      const colour = await token(page, hue);
      expect(await css(box, 'border-left-color')).toBe(colour);
      // 1.5px, which Chromium draws as a whole device pixel at 1x.
      expect(parseFloat(await css(box, 'border-left-width'))).toBeGreaterThanOrEqual(1);
      expect(await css(box, 'background-color')).toBe('rgba(0, 0, 0, 0)');
      expect(await css(box, 'box-shadow')).toBe('none');
      const label = box.locator('.myst-admonition-header-text');
      expect(await css(label, 'color')).toBe(colour);
      expect(await css(label, 'font-style')).toBe('italic');
      // A full stop after the title, as after an environment's label.
      expect(await label.first().evaluate((el) => getComputedStyle(el, '::after').content)).toBe('"."');
      await expect(box.locator('.myst-admonition-header svg').first()).toBeHidden();
    }
    // A title that ends in its own punctuation gets no second stop.
    const asked = page.locator('.qb-article aside.myst-admonition-hint .myst-admonition-header-text');
    await expect(asked).toHaveText('Why does this matter?');
    expect(await asked.evaluate((el) => getComputedStyle(el, '::after').content)).toBe('none');
    // Nor does one inside a box whose own title takes a stop; the outer
    // title keeps its stop.
    const outer = page.locator('.qb-article aside.myst-admonition-attention:has(aside.myst-admonition-caution)');
    const outerTitle = outer.locator(':scope > .myst-admonition-header > .myst-admonition-header-text');
    await expect(outerTitle).toHaveText('An outer box');
    expect(await outerTitle.evaluate((el) => getComputedStyle(el, '::after').content)).toBe('"."');
    const innerTitle = outer.locator('aside.myst-admonition-caution .myst-admonition-header-text');
    await expect(innerTitle).toHaveText('Is the inner one asked?');
    expect(await innerTitle.evaluate((el) => getComputedStyle(el, '::after').content)).toBe('none');
    // A generic admonition keeps its own title, and takes the neutral grey
    // rather than note-blue.
    await expect(page.locator('.qb-article .myst-admonition-header-text', { hasText: 'Problem' })).toBeVisible();
    const generic = page.locator('.qb-article aside.qb-admonition-generic');
    await expect(generic).toHaveCount(1);
    await expect(generic).toContainText('Problem');
    const grey = await token(page, '--qb-c-proof');
    expect(await css(generic, 'border-left-color')).toBe(grey);
    expect(await css(generic.locator('.myst-admonition-header-text'), 'color')).toBe(grey);
    // A real note is not tagged.
    await expect(page.locator('.qb-article aside.myst-admonition-note.qb-admonition-generic')).toHaveCount(1);
    await expect(page.locator('.qb-article aside.myst-admonition-note:not(.qb-admonition-generic)')).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test('collapsible admonitions and dropdowns open and close', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/ch-two/');
    const folded = page.locator('.qb-article details.myst-admonition');
    await expect(folded).toHaveCount(1);
    await expect(folded.locator('.myst-admonition-body')).toBeHidden();
    await folded.locator('summary').click();
    await expect(folded.locator('.myst-admonition-body')).toBeVisible();
    expect(await css(folded, 'background-color')).toBe('rgba(0, 0, 0, 0)');

    const dropdown = page.locator('.qb-article details.myst-dropdown');
    await expect(dropdown).toHaveCount(1);
    expect(await css(dropdown.locator('.myst-dropdown-header-title'), 'font-style')).toBe('italic');
    // A dropdown has no kind: its rule takes the proof's grey, as a generic admonition's does.
    expect(await css(dropdown, 'border-left-color')).toBe(await token(page, '--qb-c-proof'));
    await dropdown.locator('summary').click();
    await expect(dropdown.locator('.myst-dropdown-body')).toContainText('Its body.');
    await dropdown.locator('summary').click();
    await expect(dropdown.locator('.myst-dropdown-body')).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('exercises and solutions keep their mono clay label', async ({ page }) => {
    await page.goto('/ch-two/');
    const header = page.locator('#ex-double .myst-exercise-header');
    expect(await css(header, 'text-transform')).toBe('uppercase');
    expect(await css(header, 'color')).toBe(await token(page, '--qb-clay'));
    expect(await css(page.locator('#ex-double'), 'border-left-color')).toBe(await token(page, '--qb-rule'));
  });

  test('a figure enlarges on a click, with its caption, and closes again', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    const figure = page.locator('#fig-orbit');
    const img = figure.locator('img').first();
    // Once the page has run, the magnifier is ready, named for the figure,
    // and sits on the image's top-right corner; it shows on hover.
    await expect(figure.locator('.qb-zoom')).toHaveAttribute('data-ready', '');
    const button = figure.getByRole('button', { name: 'Enlarge Figure 1' });
    await expect(button).toHaveCount(1);
    expect(await css(button, 'opacity')).toBe('0');
    await img.hover();
    await expect.poll(() => css(button, 'opacity')).toBe('1');
    const inline = (await img.boundingBox())!;
    const corner = (await button.boundingBox())!;
    expect(Math.abs(inline.x + inline.width - 8 - (corner.x + corner.width))).toBeLessThan(2);
    expect(Math.abs(inline.y + 8 - corner.y)).toBeLessThan(2);
    const url = page.url();

    await img.click();
    const dialog = page.locator('dialog.qb-zoom-dialog');
    await expect(dialog).toHaveAttribute('open');
    await expect(dialog).toContainText('An orbit of the iteration.');
    // The caption names the dialog.
    await expect(page.getByRole('dialog', { name: /An orbit of the iteration/ })).toHaveCount(1);
    const big = dialog.locator('img');
    const src = (i: HTMLImageElement) => i.src;
    expect(await big.evaluate(src)).toBe(await img.evaluate(src));
    // A vector image is scaled to fit the window, well past its size on the page.
    await expect.poll(async () => (await big.boundingBox())!.width).toBeGreaterThan(inline.width * 2);
    expect(await page.evaluate(() => document.documentElement.classList.contains('qb-zoom-open'))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(button).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.classList.contains('qb-zoom-open'))).toBe(false);

    // From the keyboard, through the magnifier; the close button closes it.
    await page.keyboard.press('Enter');
    await expect(dialog).toHaveAttribute('open');
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toHaveCount(0);
    expect(page.url()).toBe(url);
    expect(errors).toEqual([]);
  });

  test('an SVG with only a viewBox keeps its width, and its magnifier its corner', async ({ page }) => {
    await page.goto('/ch-two/');
    const figure = page.locator('#fig-flow');
    await expect(figure.locator('.qb-zoom')).toHaveAttribute('data-ready', '');
    const img = (await figure.locator('img').first().boundingBox())!;
    const column = (await page.locator('.qb-article > p').first().boundingBox())!;
    expect(img.width).toBeCloseTo(column.width, 0);
    const corner = (await figure.getByRole('button', { name: /^Enlarge/ }).boundingBox())!;
    expect(Math.abs(img.x + img.width - 8 - (corner.x + corner.width))).toBeLessThan(2);
  });

  test('on a touch screen the magnifier shows without hover', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto('/ch-one/');
    expect(await page.evaluate(() => matchMedia('(hover: none)').matches)).toBe(true);
    const figure = page.locator('#fig-orbit');
    await expect(figure.locator('.qb-zoom')).toHaveAttribute('data-ready', '');
    await expect.poll(() => css(figure.locator('.qb-zoom__button'), 'opacity')).toBe('1');
    await context.close();
  });

  test('a bitmap already drawn at its own size offers no magnifier', async ({ page }) => {
    await page.goto('/ch-two/');
    await page.waitForFunction(() => history.scrollRestoration === 'manual');
    await page.waitForFunction(() => Array.from(document.images).every((i) => i.complete));
    // The SVG beside it is ready, so the page has run.
    await expect(page.locator('#fig-flow .qb-zoom')).toHaveAttribute('data-ready', '');
    const figure = page.locator('#fig-cover');
    await expect(figure.locator('.qb-zoom')).not.toHaveAttribute('data-ready');
    await expect(figure.getByRole('button', { name: /^Enlarge/ })).toBeHidden();
    await figure.locator('img').first().click();
    await expect(page.locator('dialog.qb-zoom-dialog')).toHaveCount(0);
  });

  /** An element's computed ground, and the two it may have. */
  const ground = (loc: Locator) => css(loc, 'background-color');
  const WHITE = 'rgb(255, 255, 255)';
  const NONE = 'rgba(0, 0, 0, 0)';
  /** The preface's bare markdown image (tests/fixture), black on a transparent ground. */
  const bareImage = (page: Page) => page.locator('.qb-article img[alt="A commutative square, drawn for a white page"]');
  /** The notebook's plot, a stored output outside a figure. */
  const plotOutput = (page: Page) => page.locator('[data-name="outputs-container"] img').first();

  test('content images sit on white in dark mode, and the theme’s own keep their ground', async ({ page }) => {
    // Images are drawn for a white page: in dark mode every image in the
    // content takes the figure ground, a bare one as a figure's does, so a
    // transparent drawing keeps its black lines.
    const errors = watchErrors(page);
    await page.addInitScript(() => localStorage.setItem('myst:theme', 'dark'));
    await page.goto('/preface/');
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    const bare = bareImage(page);
    await expect(bare).toHaveCount(1);
    expect(await bare.evaluate((img) => img.closest('figure') === null)).toBe(true);
    expect(await ground(bare)).toBe(WHITE);
    expect(await css(bare, 'border-radius')).toBe('2px');

    // An image outside a figure, as a cross-reference's card previews it.
    const card = await openCard(page, page.locator('.qb-article p a.hover-link[href$="#img-chain"]'));
    const previewed = card.locator('img');
    await expect(previewed).toHaveCount(1);
    expect(await previewed.evaluate((img) => img.closest('figure') === null)).toBe(true);
    expect(await ground(previewed)).toBe(WHITE);
    await page.mouse.move(5, 5);

    // As a figure's.
    await page.goto('/ch-two/');
    expect(await ground(page.locator('#fig-flow img'))).toBe(WHITE);

    // A notebook's plot output.
    await page.goto('/notebook/');
    const plot = plotOutput(page);
    await expect(plot).toBeVisible();
    expect(await plot.evaluate((img) => img.closest('figure') === null)).toBe(true);
    expect(await ground(plot)).toBe(WHITE);

    // The cover's art is the theme's, as is every image outside the article:
    // they keep their own ground.
    await page.goto('/');
    await expect(page.locator('.qb-bookcover__art img')).toHaveCount(1);
    const outside = await page
      .locator('img')
      .evaluateAll((imgs) => imgs.filter((i) => !i.closest('.qb-article')).map((i) => getComputedStyle(i).backgroundColor));
    expect(outside.length).toBeGreaterThan(0);
    for (const colour of outside) expect(colour).toBe(NONE);
    expect(errors).toEqual([]);
  });

  test('content images keep their own ground in light mode', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('myst:theme', 'light'));
    await page.goto('/preface/');
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    expect(await ground(bareImage(page))).toBe(NONE);
    await page.goto('/ch-two/');
    expect(await ground(page.locator('#fig-flow img'))).toBe(NONE);
    await page.goto('/notebook/');
    expect(await ground(plotOutput(page))).toBe(NONE);
  });

  // The class `dark-light` takes the white away in dark mode, on a figure
  // drawn for both modes (docs/dark-mode.md, "Images"). mystmd puts it on the
  // image or on something around it, so the fixture's page (figures.ipynb) has
  // it on a figure, on an image and on a code cell, with a figure and a plot
  // without it.
  const UNCLASSED = { figure: 'A figure drawn for a white page', plot: 'A plot drawn for a white page' };
  const CLASSED = {
    figure: 'A figure drawn for both modes',
    image: 'An image drawn for both modes',
    plot: 'A plot drawn for both modes',
  };
  const drawn = (within: Locator, alt: string) => within.getByAltText(alt, { exact: true });

  test('figures with the class dark-light lose the white in dark mode', async ({ page }) => {
    const errors = watchErrors(page);
    const article = page.locator('.qb-article');
    await page.goto('/figures/');
    await page.evaluate(() => localStorage.setItem('myst:theme', 'light'));
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    for (const alt of [...Object.values(UNCLASSED), ...Object.values(CLASSED)]) {
      expect(await ground(drawn(article, alt)), `${alt}, in light mode`).toBe(NONE);
    }

    await page.evaluate(() => localStorage.setItem('myst:theme', 'dark'));
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    for (const alt of Object.values(UNCLASSED)) expect(await ground(drawn(article, alt)), alt).toBe(WHITE);
    for (const alt of Object.values(CLASSED)) expect(await ground(drawn(article, alt)), alt).toBe(NONE);
    for (const alt of [...Object.values(UNCLASSED), ...Object.values(CLASSED)]) {
      expect(await css(drawn(article, alt), 'border-radius'), alt).toBe('2px');
      expect(await css(drawn(article, alt), 'padding'), alt).toBe('0px');
    }

    for (const [id, alt, expected] of [
      ['fig-white', UNCLASSED.figure, WHITE],
      ['fig-both', CLASSED.figure, NONE],
    ]) {
      // Enlarged, where the image is outside its figure.
      const figure = page.locator(`#${id}`);
      await expect(figure.locator('.qb-zoom')).toHaveAttribute('data-ready', '');
      await figure.locator('img').first().click();
      const dialog = page.locator('dialog.qb-zoom-dialog');
      await expect(dialog).toHaveAttribute('open');
      expect(await ground(drawn(dialog, alt)), `${alt}, enlarged`).toBe(expected);
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);

      // In the card that previews it.
      const card = await openCard(page, article.locator(`p a.hover-link[href$="#${id}"]`).first());
      await expect(drawn(card, alt)).toBeVisible();
      expect(await ground(drawn(card, alt)), `${alt}, in its card`).toBe(expected);
      await page.mouse.move(5, 5);
      await expect(card).toHaveCount(0);
    }
    expect(errors).toEqual([]);
  });

  test('JupyterLab’s own rule for a plot leaves the figures’ background alone', async ({ page }) => {
    // The rule is in the bundle, for a plot on a dark page. On the markup it
    // applies to, it gives an image outside the article a background; in the
    // article, neither plot takes it.
    await page.addInitScript(() => localStorage.setItem('myst:theme', 'dark'));
    await page.goto('/figures/');
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    const [outside, ...plots] = await page.evaluate((alts) => {
      const wrap = (img: Element) => {
        const outer = document.createElement('div');
        outer.setAttribute('data-jp-theme-light', 'false');
        outer.innerHTML = '<div class="jp-RenderedImage"></div>';
        img.replaceWith(outer);
        outer.firstElementChild!.append(img);
        img.classList.add('jp-needs-light-background');
        return getComputedStyle(img).backgroundColor;
      };
      const probe = document.body.appendChild(document.createElement('img'));
      return [probe, ...alts.map((alt) => document.querySelector(`.qb-article img[alt="${alt}"]`)!)].map(wrap);
    }, [UNCLASSED.plot, CLASSED.plot]);
    expect(outside, 'the rule is in the bundle').not.toBe(NONE);
    expect(plots).toEqual([WHITE, NONE]);
  });

  test('standalone images take the text column under the paragraph before them, or their col-* column', async ({
    page,
  }) => {
    // A markdown image alone in its paragraph (whose <p> myst-to-react's
    // paragraph renderer leaves out) and an image directive are the grid's
    // items through the magnifier's wrapper, which has no box
    // (tests/fixture/preface.md). Each once took the next free column beside
    // the paragraph before it.
    const errors = watchErrors(page);
    await page.goto('/preface/');
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.waitForFunction(() => Array.from(document.images).every((i) => i.complete && i.naturalWidth > 0));
    /** The three images and the paragraph before each, read at once. */
    const boxes = () =>
      page.evaluate(() => {
        const rect = (el: Element | null | undefined) => {
          const r = el!.getBoundingClientRect();
          return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
        };
        const paragraphs = Array.from(document.querySelectorAll('.qb-article > p'));
        const text = (start: string) => rect(paragraphs.find((p) => p.textContent?.startsWith(start)));
        const image = (alt: string) => rect(document.querySelector(`.qb-article img[alt="${alt}"]`));
        return {
          squareText: text('A commutative square, drawn black'),
          square: image('A commutative square, drawn for a white page'),
          chainText: text('A chain of maps'),
          chain: image('A chain of maps, wider than the text column'),
          marginText: text('The square again'),
          margin: image('The commutative square, in the margin'),
        };
      });
    const centre = (b: { left: number; right: number }) => (b.left + b.right) / 2;
    for (const width of [1360, 1000, 390]) {
      await page.setViewportSize({ width, height: 900 });
      const b = await boxes();
      // The square, narrower than the column: under its paragraph, centred in the column.
      expect(b.square.top, `the square under its paragraph at ${width}px`).toBeGreaterThanOrEqual(b.squareText.bottom - 1);
      expect(b.square.left, `the square in the column at ${width}px`).toBeGreaterThanOrEqual(b.squareText.left - 1);
      expect(b.square.right, `the square in the column at ${width}px`).toBeLessThanOrEqual(b.squareText.right + 1);
      expect(Math.abs(centre(b.square) - centre(b.squareText)), `the square centred at ${width}px`).toBeLessThanOrEqual(1);

      // The chain, wider than the column: under its paragraph, scaled to the column.
      expect(b.chain.top, `the chain under its paragraph at ${width}px`).toBeGreaterThanOrEqual(b.chainText.bottom - 1);
      expect(Math.abs(b.chain.left - b.chainText.left), `the chain's left edge at ${width}px`).toBeLessThanOrEqual(1);
      expect(Math.abs(b.chain.right - b.chainText.right), `the chain's right edge at ${width}px`).toBeLessThanOrEqual(1);

      // A paragraph's space below each, so the next paragraph does not touch it.
      expect(b.chainText.top - b.square.bottom, `space under the square at ${width}px`).toBeGreaterThanOrEqual(10);
      expect(b.marginText.top - b.chain.bottom, `space under the chain at ${width}px`).toBeGreaterThanOrEqual(10);

      // `col-margin`: in the margin, level with its paragraph, from 1080px,
      // as a margin note is; below that, in the column under it.
      if (width >= 1080) {
        expect(b.margin.left, `the margin square beside its paragraph at ${width}px`).toBeGreaterThan(b.marginText.right);
        expect(Math.abs(b.margin.top - b.marginText.top), `the margin square level at ${width}px`).toBeLessThanOrEqual(1);
      } else {
        expect(b.margin.top, `the margin square under its paragraph at ${width}px`).toBeGreaterThanOrEqual(
          b.marginText.bottom - 1,
        );
        expect(b.margin.left).toBeGreaterThanOrEqual(b.marginText.left - 1);
        expect(b.margin.right).toBeLessThanOrEqual(b.marginText.right + 1);
      }
    }
    expect(errors).toEqual([]);
  });

  test('a solution folds closed under its exercise, and opens on its label', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/ch-two/');
    // The exercise is open; its solution is folded.
    await expect(page.locator('#ex-double')).toHaveJSProperty('tagName', 'ASIDE');
    const solution = page.locator('.qb-article details.myst-exercise').filter({ hasText: 'Solution to' });
    await expect(solution).toHaveCount(1);
    await expect(solution).not.toHaveAttribute('open');
    await expect(solution.getByText('Multiply it by two.')).toBeHidden();
    const marker = () => solution.locator('summary').evaluate((s) => getComputedStyle(s, '::after').content);
    expect(await marker()).toBe('"▸"');
    // Its label keeps the exercises' mono clay.
    expect(await css(solution.locator('.myst-exercise-header'), 'color')).toBe(await token(page, '--qb-clay'));
    // The label names its exercise as text, not a link: a click anywhere on
    // it opens the solution, the exercise's name included, without leaving
    // for the exercise.
    await expect(solution.locator('summary a')).toHaveCount(0);
    const url = page.url();
    await solution.scrollIntoViewIfNeeded();
    const label = (await solution.locator('summary .myst-exercise-title').boundingBox())!;
    await page.mouse.click(label.x + label.width - 12, label.y + label.height / 2);
    await expect(solution).toHaveAttribute('open');
    await expect(solution.getByText('Multiply it by two.')).toBeVisible();
    expect(await marker()).toBe('"▾"');
    expect(page.url()).toBe(url);
    // From the keyboard, Enter on the label closes it again.
    await solution.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(solution).not.toHaveAttribute('open');
    expect(errors).toEqual([]);
  });

  test('citations in each form, their cards and the references', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    const text = page.locator('.qb-article p:has(cite)');
    await expect(text).toContainText('Banach (1922)'); // {cite}
    await expect(text.locator('.cite-group.parenthetical')).toContainText('Ljungqvist & Sargent, 2018'); // {cite:p}
    await expect(text.locator('.cite-group.narrative').first()).toContainText('Stokey'); // {cite:t}
    await expect(text).toContainText('Ljungqvist & Sargent'); // {cite:author}
    await expect(text).toContainText('2018'); // {cite:year}
    const cite = text.locator('cite').first();
    expect(await css(cite, 'font-style')).toBe('normal');
    expect(await css(cite.locator('.hover-link'), 'text-decoration-style')).toBe('dotted');

    const card = await openCard(page, text.locator('.cite-group.parenthetical cite').first());
    await expect(card).toContainText('Recursive Methods in Economic Dynamics');
    expect(await css(card, 'background-color')).toBe(await token(page, '--qb-paper'));
    expect(await css(card, 'border-left-color')).toBe(await token(page, '--qb-blue'));

    const refs = page.locator('#references.qb-notes');
    await expect(refs.locator('.myst-bibliography-header')).toHaveText(/References/);
    expect(await css(refs.locator('.myst-bibliography-header'), 'text-transform')).toBe('uppercase');
    // Muted, not faint: a heading is read, and `faint` is under AA for text.
    expect(await css(refs.locator('.myst-bibliography-header'), 'color')).toBe(await token(page, '--qb-muted'));
    await expect(refs.locator('.myst-bibliography-item')).toHaveCount(3);
    expect(await css(refs.locator('.myst-bibliography-item'), 'text-indent')).not.toBe('0px');
    expect(await css(refs.locator('.myst-bibliography-list ol'), 'list-style-type')).toBe('none');
    // The ¶ upstream shows on a hovered kicker keeps the kicker's colour, not the article's link.
    await refs.locator('.myst-bibliography-header').hover();
    const pilcrow = refs.locator('.myst-bibliography-header > a');
    expect(await css(pilcrow, 'color')).toBe(await token(page, '--qb-muted'));
    expect(await css(pilcrow, 'text-decoration-line')).toBe('none');
    // With `numbered_references` on, Pages.tsx adds `qb-bibliography--numbered` (the
    // fixture runs with it off): the entries are numbered, without the hanging indent.
    await refs.evaluate((el) => el.classList.add('qb-bibliography--numbered'));
    expect(await css(refs.locator('.myst-bibliography-list ol'), 'list-style-type')).toBe('decimal');
    expect(await css(refs.locator('.myst-bibliography-item'), 'text-indent')).toBe('0px');
    expect(errors).toEqual([]);
  });

  test('cross-references preview equations, figures, tables, theorems and sections', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    const xref = (id: string) => page.locator(`.qb-article p a.hover-link[href$="#${id}"]`).first();
    const expected: Array<[string, string]> = [
      ['eq-contraction', '.katex'],
      ['fig-orbit', 'figure img'],
      ['tbl-rates', 'table'],
      ['thm-banach', '.qb-env[data-kind="theorem"]'],
      ['sec-metric', 'h2, h3'],
    ];
    for (const [id, inside] of expected) {
      const link = xref(id);
      expect(await css(link, 'text-decoration-style')).toBe('dotted');
      const card = await openCard(page, link);
      await expect(card.locator(inside).first()).toBeVisible();
      // Move away so the next card is the only one open.
      await page.mouse.move(5, 5);
      await expect(page.locator('.hover-card-content')).toHaveCount(0);
    }
    // From another page, the theorem's card fetches ch-one's data.
    await page.goto('/ch-two/');
    const card = await openCard(page, page.locator('.qb-article a.hover-link[href*="thm-banach"]').first());
    await expect(card.locator('.qb-env__tag')).toContainText('Theorem');
    expect(errors).toEqual([]);
  });

  test('footnotes: marks, their cards, and one ruled list', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    const mark = page.locator('.qb-article [id^="fnref-"] sup a').first();
    // A bare numeral, as the design's sup.fnref draws it: no brackets.
    await expect(mark).toHaveText(/^\d+$/);
    expect(await css(mark, 'font-family')).toContain('Plex Mono');
    expect(await css(mark, 'color')).toBe(await token(page, '--qb-blue'));
    const card = await openCard(page, page.locator('.qb-article [id^="fnref-"] sup').first());
    await expect(card).toContainText('The footnote.');
    await page.mouse.move(5, 5);

    const notes = page.locator('#footnotes.qb-notes');
    await expect(notes.locator('.myst-footnotes-item')).toHaveCount(4);
    // Headed "Notes", the heading, the notes and their numbers all in the
    // muted colour: `faint` is under AA for text a reader has to read.
    await expect(notes.locator('.myst-footnotes-header')).toHaveText(/^Notes/);
    expect(await css(notes.locator('.myst-footnotes-header'), 'color')).toBe(await token(page, '--qb-muted'));
    expect(await css(notes.locator('.myst-footnotes-list'), 'color')).toBe(await token(page, '--qb-muted'));
    expect(
      await notes
        .locator('.myst-footnotes-item')
        .first()
        .evaluate((el) => getComputedStyle(el, '::marker').color),
    ).toBe(await token(page, '--qb-muted'));
    // The ↩ shown, running on after the note in its face and colour, as the
    // design's `.footnotes li` has it (`a.plain`).
    const item = notes.locator('.myst-footnotes-item').first();
    const back = item.locator('.myst-footnote-backlinks a');
    await expect(back).toBeVisible();
    expect(await css(back, 'opacity')).toBe('1');
    expect(await css(back, 'color')).toBe(await token(page, '--qb-muted'));
    expect(await css(back, 'font-family')).toContain('Newsreader');
    const [noteBox, backBox] = await Promise.all([
      item.locator('.myst-footnote-content').boundingBox(),
      back.boundingBox(),
    ]);
    expect(Math.abs(backBox!.y - noteBox!.y)).toBeLessThan(8);
    // One hairline over the list, not one over the header and another over the list.
    const ruled = await notes.locator(':scope > *').evaluateAll((els) =>
      els.filter((e) => parseFloat(getComputedStyle(e).borderTopWidth) > 0).length,
    );
    expect(ruled).toBe(1);
    // The notes stay within the page: no sideways scroll.
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth)).toBeLessThanOrEqual(1360);
    // A clicked mark takes the reader to its note, set in ink. The HashLink
    // focuses the note and replaces the URL's fragment, which leaves `:target` unset.
    const first = notes.locator('.myst-footnotes-item').first();
    expect(await css(first.locator('.myst-footnote-content'), 'color')).toBe(await token(page, '--qb-muted'));
    await mark.click();
    await expect(first).toBeFocused();
    await expect.poll(() => css(first.locator('.myst-footnote-content'), 'color')).toBe(await token(page, '--qb-ink'));
    expect(errors).toEqual([]);
  });

  test('footnotes: block content in a note keeps its own formatting', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    const notes = page.locator('#footnotes.qb-notes');
    // The notes list itself is numbered.
    expect(await css(notes.locator('.myst-footnotes-list > ol'), 'list-style-type')).toBe('decimal');
    // A parenthesised list inside a note keeps lists.css: no native marker,
    // and its drawn (a), (b).
    const list = notes.locator('#fn-c .myst-footnote-content ol.delimiter-parens');
    await expect(list.locator(':scope > li')).toHaveCount(2);
    expect(await css(list, 'list-style-type')).toBe('none');
    const drawn = await list
      .locator(':scope > li')
      .first()
      .evaluate((el) => getComputedStyle(el, '::before').content);
    expect(drawn).toBe('"(" counter(list-item, lower-alpha) ")"');
    // A note ending in code keeps its code card a block, with its border,
    // and the ↩ follows the card.
    const card = notes.locator('#fn-d .myst-footnote-content > .qb-codecard');
    await expect(card).toBeVisible();
    expect(await css(card, 'display')).toBe('block');
    expect(await css(card, 'border-top-style')).toBe('solid');
    expect(await css(card, 'border-top-width')).toBe('1px');
    expect(await css(card, 'border-top-color')).toBe(await token(page, '--qb-rule'));
    const cardBack = notes.locator('#fn-d .myst-footnote-backlinks a');
    await expect(cardBack).toBeVisible();
    const [cardBox, cardBackBox] = await Promise.all([card.boundingBox(), cardBack.boundingBox()]);
    expect(cardBackBox!.y).toBeGreaterThanOrEqual(cardBox!.y + cardBox!.height - 1);
    // A note of two paragraphs keeps the break between them, and the ↩ runs
    // on after the second.
    const paras = notes.locator('#fn-b .myst-footnote-content > p');
    await expect(paras).toHaveCount(2);
    const [p1, p2, back2] = await Promise.all([
      paras.nth(0).boundingBox(),
      paras.nth(1).boundingBox(),
      notes.locator('#fn-b .myst-footnote-backlinks a').boundingBox(),
    ]);
    expect(p2!.y - (p1!.y + p1!.height)).toBeGreaterThan(4);
    expect(Math.abs(back2!.y - p2!.y)).toBeLessThan(8);
    // A note of one paragraph still runs its ↩ on after the text.
    const text = notes.locator('#fn-a .myst-footnote-content > p');
    expect(await css(text, 'display')).toBe('inline');
    const [textBox, backBox] = await Promise.all([
      text.boundingBox(),
      notes.locator('#fn-a .myst-footnote-backlinks a').boundingBox(),
    ]);
    expect(Math.abs(backBox!.y - textBox!.y)).toBeLessThan(8);
    expect(backBox!.x).toBeGreaterThanOrEqual(textBox!.x + textBox!.width - 1);
    expect(errors).toEqual([]);
  });

  test('margin notes and asides sit in the gutter', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    const notes = page.locator('.qb-article .myst-aside');
    await expect(notes).toHaveCount(2);
    const column = await page.locator('.qb-article h2').first().boundingBox();
    for (const note of await notes.all()) {
      const box = await note.boundingBox();
      expect(box!.x).toBeGreaterThan(column!.x + 500);
      expect(await css(note, 'background-color')).toBe('rgba(0, 0, 0, 0)');
      // The design's clay ▸ before the note.
      const marker = await note.evaluate((el) => {
        const cs = getComputedStyle(el.firstElementChild ?? el, '::before');
        return { content: cs.content, color: cs.color };
      });
      expect(marker.content).toContain('▸');
      expect(marker.color).toBe(await token(page, '--qb-clay'));
    }
    // Below 1080px they fall into the column.
    await page.setViewportSize({ width: 900, height: 900 });
    const narrow = await notes.first().boundingBox();
    const narrowColumn = await page.locator('.qb-article h2').first().boundingBox();
    expect(Math.abs(narrow!.x - narrowColumn!.x)).toBeLessThan(40);
    // A filled note, as the design draws it: paper-2 and a 3px clay rule.
    expect(await css(notes.first(), 'background-color')).toBe(await token(page, '--qb-paper-2'));
    expect(await css(notes.first(), 'border-left-width')).toBe('3px');
    expect(await css(notes.first(), 'border-left-color')).toBe(await token(page, '--qb-clay'));
    expect(errors).toEqual([]);
  });

  test('the search dialog in the Manuscript style', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/ch-one/');
    await page.locator('.qb-masthead__search .myst-search-bar').click();
    const dialog = page.locator('.myst-search-dialog');
    await expect(dialog).toBeVisible();
    expect(await css(dialog, 'background-color')).toBe(await token(page, '--qb-paper'));
    const input = dialog.locator('.myst-search-input');
    await expect(input).toBeFocused();
    expect(await css(input, 'background-color')).toBe(await token(page, '--qb-paper-2'));
    await input.fill('contraction');
    const result = dialog.locator('.myst-search-result-item').first();
    await expect(result).toBeVisible();
    expect(await css(result.locator('a'), 'box-shadow')).toBe('none');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    expect(errors).toEqual([]);
  });
});
