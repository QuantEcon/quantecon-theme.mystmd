import { test, expect, type Locator, type Page } from '@playwright/test';
import { CARD_COLOURS } from '../card-colours';
import { DARK_SITE, SITE } from './sites';

/**
 * Cards and grids (styles/cards.css, and the card and grid renderers in
 * app/renderers.tsx) on the fixture's home page, at 1280 and 390px, in
 * light (the fixture under `myst start`) and in dark (its dark-default
 * static build):
 *
 *   - the start-here list, a `{grid} 1 2 2 2` with `:class: path`: four
 *     linked cards in an ordered list, labelled "Step 1" to "Step 4";
 *   - the language cards, a `{grid} 2 2 3 5`: three linked, two not, each
 *     with its own name large, its English name bold and its phase muted;
 *
 * and on the fixture's element page, elements/cards.md: cards with a
 * header, a footer and a class, linked to a site, to a file or to nothing,
 * and a reading path with a step that has no page;
 *
 * against the tokens in tests/card-colours.ts. Each grid keeps the columns
 * its author set, which the stock grid renderer lays out at Tailwind's
 * 768, 1024 and 1280px widths.
 */

const HOME = '/';
/** The fixture's element page of cards (elements/cards.md). */
const CARDS = '/cards/';

/** The start-here list, in order: each card's title, its page and its description. */
const STEPS = [
  {
    title: 'How an edition is built',
    path: '/how-it-works',
    description: 'The two phases of an edition, and why your review matters.',
  },
  {
    title: 'Access and set-up',
    path: '/getting-started',
    description: 'Your GitHub account, the invitation and where to find your work.',
  },
  {
    title: 'How a review round works',
    path: '/review-round',
    description: 'One lecture, from draft to merge to the next draft.',
  },
  {
    title: 'Reviewing on GitHub',
    path: '/reviewing-on-github',
    description: 'How to suggest changes and approve, step by step.',
  },
];

const LANGUAGE_PAGE = 'https://quantecon.github.io/project-translation/languages/';
/** The language cards, in order: the name in the language, in English, the phase lines, and the page, if any. */
const LANGUAGES = [
  { native: '日本語', english: 'Japanese', phases: ['Initial translation, starting'], link: `${LANGUAGE_PAGE}ja.html` },
  { native: 'മലയാളം', english: 'Malayalam', phases: ['Initial translation'], link: `${LANGUAGE_PAGE}ml.html` },
  { native: 'Français', english: 'French', phases: ['Published, review under way', 'Page to come'] },
  { native: '简体中文', english: 'Simplified Chinese', phases: ['Published'], link: `${LANGUAGE_PAGE}zh-cn.html` },
  { native: 'فارسی', english: 'Persian', phases: ['Published', 'Page to come'] },
];

/** The columns each grid shows at each width: `1 2 2 2` and `2 2 3 5`, by the stock grid's breakpoints. */
const WIDTHS = [
  { width: 1280, steps: 2, languages: 5 },
  { width: 390, steps: 1, languages: 2 },
];

const SCHEMES = [
  { scheme: 'light', site: SITE },
  { scheme: 'dark', site: DARK_SITE },
] as const;

const px = (rem: number) => `${rem * 16}px`;

/** Fails the test on any uncaught error, including React hydration errors (#418/#423). */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

/** Opens a page in the given mode and waits for React to hydrate it. */
async function open(page: Page, url: string, scheme: string) {
  await page.goto(url);
  await page.waitForFunction(() => {
    const link = document.querySelector('.qm-skip-link');
    return !!link && Object.keys(link).some((k) => k.startsWith('__reactProps'));
  });
  await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${scheme}\\b`));
}

/** Each `--qm-*` token the cards use, as a computed colour in the page's current mode, and the shadow. */
function tokens(page: Page) {
  const names = [...new Set(Object.values(CARD_COLOURS).flatMap((c) => Object.values(c)))];
  return page.evaluate((names) => {
    const probe = document.createElement('span');
    document.body.append(probe);
    const out: Record<string, string> = {};
    for (const name of names) {
      probe.style.color = `var(--qm-${name})`;
      out[name] = getComputedStyle(probe).color;
    }
    probe.style.boxShadow = 'var(--qm-shadow)';
    out.shadow = getComputedStyle(probe).boxShadow;
    probe.remove();
    return out;
  }, names);
}

const pathList = (page: Page) => page.locator('main ol.myst-grid.path');
/** The card whose own title is exactly `title`. */
const cardTitled = (page: Page, title: string) =>
  page
    .locator('main .qm-card__title')
    .filter({ hasText: new RegExp(`^${title}$`) })
    .locator('xpath=../..');
/** The tag and classes of each of an element's children, as `tag.class class`. */
const childTags = (el: Element) => [...el.children].map((c) => `${c.tagName.toLowerCase()}.${c.className}`);
const languageGrid = (page: Page) => page.locator('main .myst-grid:not(.path)');

/**
 * True when no box in a card, the card's own included, is cut off: each is
 * as wide as its content, or has no width. Text hidden on screen
 * (`qm-visually-hidden`), clipped to a pixel on purpose, is left out.
 */
function textFits(card: Locator) {
  return card.evaluate((el) =>
    [el, ...el.querySelectorAll('*')]
      .filter((e) => !e.closest('.qm-visually-hidden'))
      .every((e) => e.scrollWidth <= e.clientWidth || e.clientWidth === 0),
  );
}

/** How many columns a grid's items fall in: their distinct left edges. */
function columns(page: Page, items: string) {
  return page.locator(items).evaluateAll((els) => new Set(els.map((el) => Math.round(el.getBoundingClientRect().left))).size);
}

/**
 * The label drawn above each card's body on the page, in page order, as
 * Chromium lays it out: the text of the body's `::before` (a CSS counter,
 * whose value no DOM API gives), read from a DOM snapshot, or '' for a
 * body that has none.
 */
async function cardLabels(page: Page) {
  const client = await page.context().newCDPSession(page);
  const { documents, strings } = await client.send('DOMSnapshot.captureSnapshot', { computedStyles: [] });
  await client.detach();
  const { nodes, layout } = documents[0];
  const str = (i: number | undefined) => (i === undefined || i < 0 ? '' : strings[i]);
  const parent = nodes.parentIndex!;
  const classes = (n: number) => {
    const attrs = nodes.attributes![n] ?? [];
    for (let i = 0; i < attrs.length; i += 2) if (str(attrs[i]) === 'class') return str(attrs[i + 1]).split(/\s+/);
    return [];
  };
  const text = new Map<number, string>();
  layout.nodeIndex.forEach((n, k) => text.set(n, (text.get(n) ?? '') + str(layout.text[k])));
  const before = new Map<number, string>();
  nodes.pseudoType!.index.forEach((n, k) => {
    if (str(nodes.pseudoType!.value[k]) === 'before') before.set(parent[n], text.get(n) ?? '');
  });
  // The snapshot lists the nodes in document order.
  return parent.flatMap((_, n) => (classes(n).includes('qm-card__body') ? [before.get(n) ?? ''] : []));
}

/** Each card body's label on the page (cardLabels), by the card's title. */
async function labelsByTitle(page: Page) {
  const titles = await page
    .locator('main .qm-card__body')
    .evaluateAll((els) => els.map((el) => el.querySelector(':scope > .qm-card__title')?.textContent ?? ''));
  const labels = await cardLabels(page);
  expect(labels).toHaveLength(titles.length);
  return new Map(titles.map((title, i) => [title, labels[i]]));
}

for (const { scheme, site } of SCHEMES) {
  for (const { width, steps, languages } of WIDTHS) {
    test.describe(`home page cards at ${width}px in ${scheme} mode`, () => {
      test.use({ viewport: { width, height: 900 } });

      test('the start-here list: four step cards in order, each one link to its page', async ({ page }) => {
        const errors = watchErrors(page);
        await open(page, `${site}${HOME}`, scheme);
        const list = pathList(page);
        await expect(list).toHaveCount(1);
        await expect(list).toHaveAttribute('role', 'list');
        // The reading column's 1.1rem between blocks, as above any other block.
        await expect(list).toHaveCSS('margin-top', px(1.1));
        const items = list.locator(':scope > li');
        await expect(items).toHaveCount(STEPS.length);
        for (const [i, step] of STEPS.entries()) {
          const item = items.nth(i);
          // The card is the item's one child, and it is the item's one link.
          expect(await item.evaluate((li) => [li.children.length, li.firstElementChild?.tagName])).toEqual([1, 'A']);
          await expect(item.locator('a')).toHaveCount(1);
          const card = item.locator(':scope > a.qm-card');
          await expect(card).toHaveAttribute('href', new RegExp(`^${step.path}/?$`));
          await expect(card.locator('.qm-card__title')).toHaveText(step.title);
          await expect(card.locator('.qm-card__body > p')).toHaveText([step.description]);
        }
        // The steps' labels, and none on the language cards.
        expect(await cardLabels(page)).toEqual([
          ...STEPS.map((_, i) => `STEP ${i + 1}`),
          ...LANGUAGES.map(() => ''),
        ]);
        expect(await columns(page, 'main ol.path > li')).toBe(steps);
        expect(errors).toEqual([]);
      });

      test("each step's label, title and description are drawn as the prototype's", async ({ page }) => {
        await open(page, `${site}${HOME}`, scheme);
        const t = await tokens(page);
        const bodies = pathList(page).locator('.qm-card__body');
        const labels = await bodies.evaluateAll((els) =>
          els.map((el) => {
            const s = getComputedStyle(el, '::before');
            return { style: [s.color, s.fontSize, s.fontWeight, s.textTransform], spacing: parseFloat(s.letterSpacing) };
          }),
        );
        expect(labels).toHaveLength(STEPS.length);
        for (const label of labels) {
          expect(label.style).toEqual([t[CARD_COLOURS.stepLabel.text], px(0.72), '750', 'uppercase']);
          // 0.09em of the label's 11.52px.
          expect(label.spacing).toBeCloseTo(1.0368, 3);
        }
        for (const title of await pathList(page).locator('.qm-card__title').all()) {
          await expect(title).toHaveCSS('color', t[CARD_COLOURS.title.text]);
          await expect(title).toHaveCSS('font-size', '17px');
          await expect(title).toHaveCSS('font-weight', '720');
          await expect(title).toHaveCSS('text-decoration-line', 'none');
        }
        for (const description of await pathList(page).locator('.qm-card__body > p').all()) {
          await expect(description).toHaveCSS('color', t[CARD_COLOURS.text.text]);
          await expect(description).toHaveCSS('font-size', '14px');
        }
      });

      test('the language cards: their columns, the linked ones, and each name and phase', async ({ page }) => {
        const errors = watchErrors(page);
        await open(page, `${site}${HOME}`, scheme);
        const t = await tokens(page);
        const grid = languageGrid(page);
        await expect(grid).toHaveCount(1);
        await expect(grid).toHaveCSS('margin-top', px(1.1));
        const cards = grid.locator(':scope > .qm-card');
        await expect(cards).toHaveCount(LANGUAGES.length);
        for (const [i, lang] of LANGUAGES.entries()) {
          const card = cards.nth(i);
          if (lang.link) {
            expect(await card.evaluate((el) => el.tagName)).toBe('A');
            await expect(card).toHaveAttribute('href', lang.link);
          } else {
            expect(await card.evaluate((el) => el.tagName)).toBe('DIV');
            await expect(card.locator('a')).toHaveCount(0);
          }
          const title = card.locator('.qm-card__title');
          await expect(title).toHaveText(lang.native);
          await expect(title).toHaveCSS('font-size', px(1.6));
          await expect(title).toHaveCSS('font-weight', '600');
          await expect(title).toHaveCSS('color', t[CARD_COLOURS.title.text]);
          const name = card.locator('p.qm-card__name');
          await expect(name).toHaveText(lang.english);
          await expect(name).toHaveCSS('font-size', '17px');
          await expect(name).toHaveCSS('color', t[CARD_COLOURS.name.text]);
          await expect(name.locator('strong')).toHaveCSS('font-weight', '720');
          await expect(name.locator('strong')).toHaveCSS('color', t[CARD_COLOURS.name.text]);
          const phases = card.locator('.qm-card__body > p:not(.qm-card__name)');
          await expect(phases).toHaveText(lang.phases);
          for (const phase of await phases.all()) {
            await expect(phase).toHaveCSS('font-size', '14px');
            await expect(phase).toHaveCSS('color', t[CARD_COLOURS.text.text]);
          }
        }
        expect(await columns(page, 'main .myst-grid:not(.path) > .qm-card')).toBe(languages);
        expect(errors).toEqual([]);
      });

      test("every card's background and border come from the tokens, with no shadow at rest", async ({ page }) => {
        await open(page, `${site}${HOME}`, scheme);
        const t = await tokens(page);
        const cards = await page.locator('main .qm-card').evaluateAll((els) =>
          els.map((el) => {
            const s = getComputedStyle(el);
            return [s.backgroundColor, s.borderTopColor, s.borderTopWidth, s.borderRadius, s.boxShadow, s.color];
          }),
        );
        expect(cards).toHaveLength(STEPS.length + LANGUAGES.length);
        for (const card of cards) {
          expect(card).toEqual([
            t[CARD_COLOURS.card.background],
            t[CARD_COLOURS.card.border],
            '1px',
            '10px',
            'none',
            t[CARD_COLOURS.card.text],
          ]);
        }
        // The page's own background is the same token: the border sets a card apart.
        await expect(page.locator('body')).toHaveCSS('background-color', t[CARD_COLOURS.card.background]);
      });

      test("nothing is wider than the window, and every card's text fits inside it", async ({ page }) => {
        await open(page, `${site}${HOME}`, scheme);
        const [scrollWidth, innerWidth] = await page.evaluate(() => [
          document.documentElement.scrollWidth,
          window.innerWidth,
        ]);
        expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
        const column = await page.locator('main .qm-doc-body').evaluate((el) => el.getBoundingClientRect().right);
        for (const card of await page.locator('main .qm-card').all()) {
          expect(await textFits(card)).toBe(true);
          const box = (await card.boundingBox())!;
          expect(box.x + box.width).toBeLessThanOrEqual(Math.ceil(column));
        }
      });
    });
  }

  test.describe(`home page cards in ${scheme} mode`, () => {
    test('a linked card reacts to the pointer with the accent border and the shadow; an unlinked one does not', async ({
      page,
    }) => {
      await open(page, `${site}${HOME}`, scheme);
      const t = await tokens(page);
      const hovered = async (selector: string) => {
        const card = page.locator(selector).first();
        await card.hover();
        await page.waitForTimeout(50);
        return card.evaluate((el) => {
          const s = getComputedStyle(el);
          return [s.borderTopColor, s.boxShadow];
        });
      };
      const linked = [t[CARD_COLOURS.hover.border], t.shadow];
      expect(await hovered('main ol.path a.qm-card')).toEqual(linked);
      expect(await hovered('main .myst-grid:not(.path) > a.qm-card')).toEqual(linked);
      expect(await hovered('main .myst-grid:not(.path) > div.qm-card')).toEqual([t[CARD_COLOURS.card.border], 'none']);
    });

    test('following a step card opens its page', async ({ page }) => {
      await open(page, `${site}${HOME}`, scheme);
      await pathList(page).locator('a.qm-card').nth(2).click();
      await expect(page).toHaveURL(/\/review-round\/?$/);
      await expect(page.locator('h1')).toHaveText('How a review round works');
    });
  });
}

test.describe('home page cards to a screen reader', () => {
  test('the steps are a list of four links, each named by its title and description, without the visual label', async ({
    page,
  }) => {
    await page.goto(HOME);
    const client = await page.context().newCDPSession(page);
    // The path's <ol>, and Chromium's accessibility tree, matched by DOM node.
    const { root } = await client.send('DOM.getDocument', { depth: 0 });
    const { nodeId } = await client.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'main ol.path' });
    const { node: ol } = await client.send('DOM.describeNode', { nodeId });
    const { nodes } = await client.send('Accessibility.getFullAXTree');
    await client.detach();
    const byId = new Map(nodes.map((n) => [n.nodeId, n]));
    const kids = (n: (typeof nodes)[number]) => (n.childIds ?? []).map((id) => byId.get(id)!).filter(Boolean);
    const link = (n: (typeof nodes)[number]) => kids(n).find((k) => k.role?.value === 'link');
    const list = nodes.find((n) => n.backendDOMNodeId === ol.backendNodeId);
    expect(list?.role?.value).toBe('list');
    const items = kids(list!);
    expect(items.map((k) => k.role?.value)).toEqual(STEPS.map(() => 'listitem'));
    expect(items.map((k) => link(k)!.name?.value)).toEqual(STEPS.map((s) => `${s.title} ${s.description}`));
    // A linked language card is one link, named by all its lines, and,
    // as it opens in a new tab, by that last.
    const japanese = nodes.find((n) => n.role?.value === 'link' && n.name?.value?.startsWith('日本語'));
    expect(japanese?.name?.value).toBe('日本語 Japanese Initial translation, starting (opens in a new tab)');
  });
});

test.describe("the home page's title", () => {
  for (const { width, size } of [
    { width: 1280, size: px(2.9) },
    { width: 390, size: px(2.1) },
  ]) {
    test(`is ${size} at ${width}px, where another page's is 34px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(HOME);
      await expect(page.locator('main article')).toHaveClass(/\bqm-doc--home\b/);
      await expect(page.locator('main h1')).toHaveCSS('font-size', size);
      await page.goto('/review-round/');
      await expect(page.locator('main article')).not.toHaveClass(/\bqm-doc--home\b/);
      await expect(page.locator('main h1')).toHaveCSS('font-size', '34px');
    });
  }

  test('its header is no wider than 46rem, where the column is wider on a wide window', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto(HOME);
    const width = (selector: string) => page.locator(selector).evaluate((el) => el.getBoundingClientRect().width);
    expect(await width('main .qm-doc-header')).toBe(46 * 16);
    expect(await width('main .qm-doc-body')).toBeGreaterThan(46 * 16);
    await page.goto('/review-round/');
    expect(await width('main .qm-doc-header')).toBe(await width('main .qm-doc-body'));
  });
});

for (const { scheme, site } of SCHEMES) {
  test.describe(`the cards page in ${scheme} mode`, () => {
    test('a card with a header, a footer and a class, linked to a site, which opens in a new tab', async ({ page }) => {
      const errors = watchErrors(page);
      await open(page, `${site}${CARDS}`, scheme);
      const card = cardTitled(page, 'Review by hand');
      await expect(card).toHaveCount(1);
      expect(await card.evaluate((el) => [el.tagName, [...el.classList]])).toEqual(['A', ['qm-card', 'featured']]);
      await expect(card).toHaveAttribute('href', 'https://quantecon.github.io/project-translation/review-by-hand.html');
      await expect(card).toHaveAttribute('target', '_blank');
      await expect(card).toHaveAttribute('rel', 'noopener noreferrer');
      // Its parts in order, the `:header:` and `:footer:` options as bands,
      // then the words that say it opens in a new tab.
      expect(await card.evaluate(childTags)).toEqual([
        'div.qm-card__header',
        'div.qm-card__body',
        'div.qm-card__footer',
        'span.qm-visually-hidden',
      ]);
      await expect(card.locator(':scope > .qm-card__header')).toHaveText('Rule');
      await expect(card.locator(':scope > .qm-card__body > .qm-card__title')).toHaveText('Review by hand');
      await expect(card.locator(':scope > .qm-card__body > p')).toHaveText([
        'Make every suggestion yourself, without AI tools or machine translation.',
      ]);
      await expect(card.locator(':scope > .qm-card__footer')).toHaveText('For every review round');
      expect(errors).toEqual([]);
    });

    test('a card with a header and a footer around ^^^ and +++, and no link', async ({ page }) => {
      await open(page, `${site}${CARDS}`, scheme);
      const card = cardTitled(page, 'Glossaries');
      await expect(card).toHaveCount(1);
      expect(await card.evaluate((el) => [el.tagName, el.className])).toEqual(['DIV', 'qm-card']);
      await expect(card.locator('a')).toHaveCount(0);
      expect(await card.evaluate(childTags)).toEqual([
        'div.qm-card__header',
        'div.qm-card__body',
        'div.qm-card__footer',
      ]);
      await expect(card.locator(':scope > .qm-card__header')).toHaveText('Reference');
      await expect(card.locator(':scope > .qm-card__body > p')).toHaveText([
        'One file for each language, with the terms the engine uses.',
      ]);
      await expect(card.locator(':scope > .qm-card__footer')).toHaveText('Updated after each review');
    });

    test("a header and a footer are bands on the surface, in the muted text, ruled off from the card's body", async ({
      page,
    }) => {
      await open(page, `${site}${CARDS}`, scheme);
      const t = await tokens(page);
      const bands = page.locator('main .qm-card > :is(.qm-card__header, .qm-card__footer)');
      await expect(bands).toHaveCount(4);
      for (const band of await bands.all()) {
        await expect(band).toHaveCSS('background-color', t[CARD_COLOURS.band.background]);
        await expect(band).toHaveCSS('color', t[CARD_COLOURS.band.text]);
        await expect(band).toHaveCSS('font-size', '14px');
        await expect(band).toHaveCSS('padding', `${0.45 * 16}px 16px`);
        await expect(band.locator(':scope > p')).toHaveCSS('margin', '0px');
      }
      for (const header of await page.locator('main .qm-card > .qm-card__header').all()) {
        await expect(header).toHaveCSS('border-bottom', `1px solid ${t[CARD_COLOURS.band.border]}`);
        await expect(header).toHaveCSS('border-top-width', '0px');
      }
      for (const footer of await page.locator('main .qm-card > .qm-card__footer').all()) {
        await expect(footer).toHaveCSS('border-top', `1px solid ${t[CARD_COLOURS.band.border]}`);
        await expect(footer).toHaveCSS('border-bottom-width', '0px');
      }
      // A card's class does not change how it is drawn.
      const featured = page.locator('main .qm-card.featured');
      await expect(featured).toHaveCSS('background-color', t[CARD_COLOURS.card.background]);
      await expect(featured).toHaveCSS('border-top-color', t[CARD_COLOURS.card.border]);
    });

    test('a card that links to a file opens the file in a new tab', async ({ page }) => {
      await open(page, `${site}${CARDS}`, scheme);
      const card = cardTitled(page, 'The suggestion button');
      expect(await card.evaluate((el) => el.tagName)).toBe('A');
      await expect(card).toHaveAttribute('href', /\/suggestion-button-[0-9a-f]+\.svg$/);
      await expect(card).toHaveAttribute('target', '_blank');
      await expect(card).toHaveAttribute('rel', 'noopener noreferrer');
      const href = await card.evaluate((el) => (el as HTMLAnchorElement).href);
      const response = await page.request.get(href);
      expect(response.status()).toBe(200);
      expect(await response.text()).toContain('<svg');
    });

    test("a reading path's step with no page is a card that is not a link, numbered with the others", async ({
      page,
    }) => {
      await open(page, `${site}${CARDS}`, scheme);
      const t = await tokens(page);
      const items = pathList(page).first().locator(':scope > li');
      await expect(items).toHaveCount(3);
      expect(
        await items.evaluateAll((lis) => lis.map((li) => [li.children.length, li.firstElementChild?.tagName])),
      ).toEqual([
        [1, 'A'],
        [1, 'DIV'],
        [1, 'A'],
      ]);
      await expect(items.nth(0).locator(':scope > a')).toHaveAttribute('href', /^\/how-it-works\/?$/);
      await expect(items.nth(2).locator(':scope > a')).toHaveAttribute('href', /^\/review-round\/?$/);
      await expect(items.nth(1).locator('a')).toHaveCount(0);
      const labels = await labelsByTitle(page);
      const steps = ['How an edition is built', 'Your language’s page', 'How a review round works'];
      expect(steps.map((title) => labels.get(title))).toEqual(['STEP 1', 'STEP 2', 'STEP 3']);
      // Drawn as the linked steps are, and still under the pointer.
      const unlinked = items.nth(1).locator(':scope > div.qm-card');
      await expect(unlinked.locator('.qm-card__title')).toHaveCSS('font-size', '17px');
      await expect(unlinked.locator('.qm-card__title')).toHaveCSS('font-weight', '720');
      await expect(unlinked.locator('.qm-card__body > p')).toHaveCSS('color', t[CARD_COLOURS.text.text]);
      await unlinked.hover();
      await page.waitForTimeout(50);
      const drawn = await unlinked.evaluate((el) => {
        const s = getComputedStyle(el);
        return [s.borderTopColor, s.boxShadow];
      });
      expect(drawn).toEqual([t[CARD_COLOURS.card.border], 'none']);
    });

    test("only a path's own cards are steps: not a card with the class path, nor a grid's cards in a step", async ({
      page,
    }) => {
      await open(page, `${site}${CARDS}`, scheme);
      const labels = await labelsByTitle(page);
      const titles = ['Vocabulary', 'Find your edition', '日本語', '简体中文'];
      expect(titles.map((title) => labels.get(title))).toEqual(['', 'STEP 1', '', '']);
      // `:class: path` on a card: kept, on a link that is in no list.
      const vocabulary = cardTitled(page, 'Vocabulary');
      expect(await vocabulary.evaluate((el) => [el.tagName, [...el.classList], !!el.closest('ol, li')])).toEqual([
        'A',
        ['qm-card', 'path'],
        false,
      ]);
      await expect(vocabulary).toHaveAttribute('href', /^\/vocabulary\/?$/);
      // It, and each card of the grid inside the step, is drawn as a card:
      // the card's padding, no label, and its title large.
      for (const title of ['Vocabulary', '日本語', '简体中文']) {
        const body = cardTitled(page, title).locator(':scope > .qm-card__body');
        expect(await body.evaluate((el) => getComputedStyle(el, '::before').content), title).toBe('none');
        await expect(body, title).toHaveCSS('padding', `${0.9 * 16}px 16px`);
        await expect(body.locator(':scope > .qm-card__title'), title).toHaveCSS('font-size', px(1.6));
        await expect(body.locator(':scope > .qm-card__title'), title).toHaveCSS('font-weight', '600');
      }
      // The step that holds the grid is drawn as a step.
      const step = cardTitled(page, 'Find your edition').locator(':scope > .qm-card__body');
      await expect(step).toHaveCSS('padding', `${0.95 * 16}px 16px 16px`);
      await expect(step.locator(':scope > .qm-card__title')).toHaveCSS('font-size', '17px');
      await expect(step.locator(':scope > .myst-grid:not(.path) > .qm-card')).toHaveCount(2);
    });

    test('a card and a path stand apart from the blocks around them in a list, a callout, a tab, a dropdown, a div', async ({
      page,
    }) => {
      await open(page, `${site}${CARDS}`, scheme);
      // A container's blocks, from its opening paragraph: their tags, and
      // the space between each block and the one before it.
      const blocks = (opening: RegExp) =>
        page.locator('main p', { hasText: opening }).evaluate((p) => {
          const all = [...p.parentElement!.children];
          return {
            tags: all.map((el) => el.tagName),
            gaps: all.slice(1).map((el, i) => el.getBoundingClientRect().top - all[i].getBoundingClientRect().bottom),
          };
        });
      const expectBlocks = async (opening: RegExp, gaps: number[]) => {
        const found = await blocks(opening);
        expect(found.tags, String(opening)).toEqual(['P', 'DIV', 'DIV', 'OL']);
        expect(found.gaps, String(opening)).toHaveLength(gaps.length);
        found.gaps.forEach((gap, i) => expect(gap, `${opening} ${i}`).toBeCloseTo(gaps[i], 1));
      };
      // A list item and a callout set the space between their blocks:
      // 0.5rem, and 0.4rem above a list in a list item.
      await expectBlocks(/A list item.s blocks stand apart/, [8, 8, 6.4]);
      await expectBlocks(/A callout.s blocks stand apart/, [8, 8, 8]);
      // A tab, a dropdown and a div do not: a card, as a paragraph and a
      // list there, stands 1.25em from its neighbours.
      for (const opening of [/A tab.s blocks/, /A dropdown.s blocks/, /A div.s blocks/]) {
        await expectBlocks(opening, [21.25, 21.25, 21.25]);
      }
      // In the reading column, the column's 1.1rem above a card and none
      // below it; in a grid, none: the grid's gap.
      const top = cardTitled(page, 'Review by hand');
      expect(await top.evaluate((el) => [getComputedStyle(el).marginTop, getComputedStyle(el).marginBottom])).toEqual([
        px(1.1),
        '0px',
      ]);
      const inGrids = page.locator('main .myst-grid > .qm-card, main .myst-grid > li > .qm-card');
      await expect(inGrids).toHaveCount(16);
      for (const margins of await inGrids.evaluateAll((els) =>
        els.map((el) => [getComputedStyle(el).marginTop, getComputedStyle(el).marginBottom]),
      )) {
        expect(margins).toEqual(['0px', '0px']);
      }
    });

    test('a card that opens in a new tab has an arrow after its title and says so; others have neither', async ({
      page,
    }) => {
      for (const [path, newTabs] of [
        [HOME, 3],
        [CARDS, 2],
      ] as const) {
        await open(page, `${site}${path}`, scheme);
        const t = await tokens(page);
        const cards = await page.locator('main .qm-card').evaluateAll((els) =>
          els.map((el) => ({
            newTab: el.getAttribute('target') === '_blank',
            arrows: el.querySelectorAll(':scope > .qm-card__body > .qm-card__title > svg[aria-hidden="true"]').length,
            svgs: el.querySelectorAll('svg').length,
            said: [...el.querySelectorAll('.qm-visually-hidden')].map((s) => [s.textContent, s === el.lastElementChild]),
          })),
        );
        expect(cards.filter((card) => card.newTab), path).toHaveLength(newTabs);
        for (const card of cards) {
          expect(card, path).toEqual(
            card.newTab
              ? { newTab: true, arrows: 1, svgs: 1, said: [[' (opens in a new tab)', true]] }
              : { newTab: false, arrows: 0, svgs: 0, said: [] },
          );
        }
        for (const arrow of await page.locator('main .qm-card__title > svg').all()) {
          await expect(arrow).toHaveCSS('color', t[CARD_COLOURS.arrow.text]);
          // 0.8rem, to the layout's 1/64px.
          const { width, height } = (await arrow.boundingBox())!;
          expect(width).toBeCloseTo(0.8 * 16, 1);
          expect(height).toBeCloseTo(0.8 * 16, 1);
        }
      }
    });

    test("nothing is wider than the window at 390px, and every card's text fits inside it", async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 900 });
      await open(page, `${site}${CARDS}`, scheme);
      const [scrollWidth, innerWidth] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        window.innerWidth,
      ]);
      expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
      for (const card of await page.locator('main .qm-card').all()) {
        expect(await textFits(card)).toBe(true);
      }
    });
  });
}

test.describe('the cards page to a screen reader', () => {
  test('a card that opens in a new tab ends its name with that; a card that opens in place does not', async ({
    page,
  }) => {
    await page.goto(CARDS);
    const client = await page.context().newCDPSession(page);
    // The cards that are links, and Chromium's accessibility tree, matched by DOM node.
    const { root } = await client.send('DOM.getDocument', { depth: 0 });
    const { nodeIds } = await client.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: 'main a.qm-card' });
    const links = await Promise.all(nodeIds.map((nodeId) => client.send('DOM.describeNode', { nodeId })));
    const { nodes } = await client.send('Accessibility.getFullAXTree');
    await client.detach();
    const nameOf = (backendNodeId: number) =>
      nodes.find((n) => n.backendDOMNodeId === backendNodeId && n.role?.value === 'link')?.name?.value;
    // A card's header and footer are read with it, in their places.
    expect(links.map(({ node }) => nameOf(node.backendNodeId))).toEqual([
      'Rule Review by hand Make every suggestion yourself, without AI tools or machine translation. For every review round (opens in a new tab)',
      'The suggestion button The button in GitHub’s review box that inserts a suggestion. (opens in a new tab)',
      'How an edition is built The two phases of an edition.',
      'How a review round works One lecture, from draft to merge.',
      'Vocabulary The words this manual uses.',
    ]);
  });
});
