import { test, expect, type Page } from '@playwright/test';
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
 * against the tokens in tests/card-colours.ts. Each grid keeps the columns
 * its author set, which the stock grid renderer lays out at Tailwind's
 * 768, 1024 and 1280px widths.
 */

const HOME = '/';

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
const languageGrid = (page: Page) => page.locator('main .myst-grid:not(.path)');

/** How many columns a grid's items fall in: their distinct left edges. */
function columns(page: Page, items: string) {
  return page.locator(items).evaluateAll((els) => new Set(els.map((el) => Math.round(el.getBoundingClientRect().left))).size);
}

/**
 * The text of each step's label, as Chromium lays it out: the `::before` of
 * each card's body in the path (a CSS counter, whose value no DOM API
 * gives), read from a DOM snapshot, in page order.
 */
async function stepLabels(page: Page) {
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
  const inPath = (n: number): boolean => n >= 0 && (classes(n).includes('path') || inPath(parent[n]));
  const text = new Map<number, string>();
  layout.nodeIndex.forEach((n, k) => text.set(n, (text.get(n) ?? '') + str(layout.text[k])));
  const labels: string[] = [];
  nodes.pseudoType!.index.forEach((n, k) => {
    const body = parent[n];
    if (str(nodes.pseudoType!.value[k]) === 'before' && classes(body).includes('qm-card__body') && inPath(body)) {
      labels.push(text.get(n) ?? '');
    }
  });
  return labels;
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
        expect(await stepLabels(page)).toEqual(['STEP 1', 'STEP 2', 'STEP 3', 'STEP 4']);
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
          const fits = await card.evaluate((el) =>
            [el, ...el.querySelectorAll('*')].every((e) => e.scrollWidth <= e.clientWidth || e.clientWidth === 0),
          );
          expect(fits).toBe(true);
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
    // A linked language card is one link, named by all its lines.
    const japanese = nodes.find((n) => n.role?.value === 'link' && n.name?.value?.startsWith('日本語'));
    expect(japanese?.name?.value).toBe('日本語 Japanese Initial translation, starting');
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
