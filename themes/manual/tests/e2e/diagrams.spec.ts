import { test, expect, type Page } from '@playwright/test';
import { DIAGRAM_CLASSES, DIAGRAM_FRAME } from '../diagram-colours';
import { DARK_SITE, SITE } from './sites';

/**
 * Diagrams (app/diagrams.ts, app/svg.ts, the figure and image renderers in
 * app/renderers.tsx, styles/diagrams.css), in light (the fixture under
 * `myst start`) and in dark (its dark-default static build, which runs the
 * same loaders through `myst build --html`):
 *
 *   - a figure with the class `diagram` holds its SVG inline, named for
 *     assistive technology, on the pages that have one;
 *   - each `d-*` class is drawn in its tokens, and the reader's toggle and
 *     the site's default colour mode recolour it, with no reload;
 *   - a static page draws it coloured with scripts off;
 *   - on a phone, the diagram scrolls inside its frame;
 *   - a figure without `diagram`, and a diagram that cannot be placed
 *     inline, are images;
 *   - no two diagrams, copies or previews share an id, and a link to a
 *     labelled diagram lands on it.
 */

const DIAGRAMS = '/diagrams/';

/** The pages with diagrams placed inline, and how each one's accessible name starts. */
const INLINE: Record<string, RegExp[]> = {
  '/how-it-works/': [/^The two phases of an edition\. Initial translation:/],
  '/review-round/': [/^One review round\. 1: @mmcky drafts/],
  '/reviewing-on-github/': [/^A suggestion block before and after you edit it\. Before:/],
  [DIAGRAMS]: [
    /^The parts of a diagram\. A shaded band/,
    /^A suggestion block before and after you edit it\. Before:/,
    /^A suggestion block before and after you edit it\. Before:/,
  ],
};

/** The diagrams page's figures that are shown as images: their file and alt text. */
const AS_IMAGES = [
  { file: /\/exported-entity-[0-9a-f]+\.svg$/, alt: 'Exported with an entity: Draft, then Review, in the drawing\'s own colours.' },
  { file: /\/exported-style-[0-9a-f]+\.svg$/, alt: "Exported with a stylesheet: Draft, then Review, in the drawing's own colours." },
];

const SCHEMES = [
  { scheme: 'light', site: SITE },
  { scheme: 'dark', site: DARK_SITE },
] as const;

/** Fails the test on any uncaught error, including React hydration errors (#418/#423). */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

/** Opens a page and waits for React to hydrate it. */
async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForFunction(() => {
    const link = document.querySelector('.qm-skip-link');
    return !!link && Object.keys(link).some((k) => k.startsWith('__reactProps'));
  });
}

/** Each `--qm-*` token a diagram uses, as a computed colour in the page's current mode. */
function tokens(page: Page) {
  const names = [
    ...new Set([
      ...Object.values(DIAGRAM_CLASSES).flatMap((c) => [c.fill, 'stroke' in c ? c.stroke : 'none']),
      ...Object.values(DIAGRAM_FRAME),
    ]),
  ].filter((n) => n !== 'none');
  return page.evaluate((names) => {
    const probe = document.createElement('span');
    document.body.append(probe);
    const out: Record<string, string> = { none: 'none' };
    for (const name of names) {
      probe.style.color = `var(--qm-${name})`;
      out[name] = getComputedStyle(probe).color;
    }
    probe.remove();
    return out;
  }, names);
}

/** The computed fill and stroke of the first element with `selector` in the page's main column. */
function paint(page: Page, selector: string) {
  return page.locator(`main ${selector}`).first().evaluate((el) => {
    const s = getComputedStyle(el);
    return { fill: s.fill, stroke: s.stroke };
  });
}

/** The fill and stroke the toggle test reads: a reader's node and a flow. */
async function nodeAndFlow(page: Page) {
  return { node: await paint(page, '.qm-diagram .d-node-accent'), flow: await paint(page, '.qm-diagram .d-flow') };
}
async function expected(page: Page) {
  const t = await tokens(page);
  return {
    node: { fill: t['accent-soft'], stroke: t.accent },
    flow: { fill: 'none', stroke: t.accent },
  };
}

for (const { scheme, site } of SCHEMES) {
  test.describe(`diagrams in ${scheme} mode`, () => {
    test('each diagram figure holds its SVG inline, named, with its caption', async ({ page }) => {
      const errors = watchErrors(page);
      for (const [path, names] of Object.entries(INLINE)) {
        await open(page, `${site}${path}`);
        await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${scheme}\\b`));
        const figures = page.locator('main figure.diagram:has(.qm-diagram)');
        await expect(figures).toHaveCount(names.length);
        for (const [i, name] of names.entries()) {
          const figure = figures.nth(i);
          const svg = figure.locator(':scope > .qm-diagram > svg');
          await expect(svg).toHaveCount(1);
          await expect(svg).toHaveAttribute('role', 'img');
          await expect(svg).toHaveAttribute('aria-label', name);
          await expect(figure.locator('img')).toHaveCount(0);
          await expect(figure.locator(':scope > figcaption')).toHaveCount(1);
          await expect(svg).toBeVisible();
        }
      }
      expect(errors).toEqual([]);
    });

    test('every d-* class is drawn in its tokens', async ({ page }) => {
      await open(page, `${site}${DIAGRAMS}`);
      const t = await tokens(page);
      const parts = page.locator('main #fig-diagram-parts svg');
      for (const [cls, c] of Object.entries(DIAGRAM_CLASSES)) {
        const drawn = parts.locator(`.${cls}`);
        expect(await drawn.count(), `.${cls} is in the diagram`).toBeGreaterThan(0);
        const paints = await drawn.evaluateAll((els) =>
          els.map((el) => {
            const s = getComputedStyle(el);
            return { fill: s.fill, stroke: s.stroke };
          }),
        );
        const want = { fill: t[c.fill], stroke: t['stroke' in c ? c.stroke : 'none'] };
        for (const p of paints) expect(p, `.${cls}`).toEqual(want);
      }
    });

    test("the diagram's text is in the manual's faces, at the prototype's sizes", async ({ page }) => {
      await open(page, `${site}${DIAGRAMS}`);
      const parts = page.locator('main #fig-diagram-parts svg');
      const text = (cls: string) =>
        parts
          .locator(`.${cls}`)
          .first()
          .evaluate((el) => {
            const s = getComputedStyle(el);
            return [s.fontFamily.split(',')[0].replace(/"/g, ''), s.fontSize, s.fontWeight];
          });
      expect(await text('d-label')).toEqual(['Atkinson Hyperlegible Next', '14px', '720']);
      expect(await text('d-sub')).toEqual(['Atkinson Hyperlegible Next', '12px', '400']);
      expect(await text('d-band-label')).toEqual(['Atkinson Hyperlegible Next', '11px', '750']);
      expect(await text('d-flow-label')).toEqual(['Atkinson Hyperlegible Next', '12px', '650']);
      expect(await text('d-edge-label')).toEqual(['Atkinson Hyperlegible Next', '12px', '400']);
      expect(await text('d-num')).toEqual(['Atkinson Hyperlegible Next', '12px', '750']);
      expect(await text('d-mono')).toEqual(['IBM Plex Mono', '11.5px', '400']);
      const dash = await parts.locator('.d-flow-dash').first().evaluate((el) => getComputedStyle(el).strokeDasharray);
      expect(dash).toBe('5px, 4px');
    });

    test("the diagram sits in the prototype's frame, its caption muted", async ({ page }) => {
      await open(page, `${site}${DIAGRAMS}`);
      const t = await tokens(page);
      const figure = page.locator('main #fig-diagram-parts');
      await expect(figure).toHaveCSS('background-color', t[DIAGRAM_FRAME.background]);
      for (const side of ['top', 'right', 'bottom', 'left']) {
        await expect(figure).toHaveCSS(`border-${side}-color`, t[DIAGRAM_FRAME.border]);
        await expect(figure).toHaveCSS(`border-${side}-width`, '1px');
      }
      await expect(figure).toHaveCSS('border-radius', '10px');
      await expect(figure).toHaveCSS('padding', '16px 16px 14.4px');
      const caption = figure.locator(':scope > figcaption');
      await expect(caption).toHaveCSS('color', t[DIAGRAM_FRAME.caption]);
      await expect(caption).toHaveCSS('font-size', '14px');
      await expect(caption).toHaveCSS('margin-top', '12px');
      // The SVG fills the frame, which is wider than its 600px floor here.
      const [svgWidth, boxWidth] = await figure
        .locator('.qm-diagram')
        .evaluate((box) => [box.querySelector('svg')!.getBoundingClientRect().width, box.clientWidth]);
      expect(svgWidth).toBe(boxWidth);
      expect(boxWidth).toBeGreaterThan(600);
      // Not a scrolling region while the diagram fits.
      await expect(figure.locator('.qm-diagram')).not.toHaveAttribute('role', 'region');
    });

    test('a figure without the class diagram is still an image', async ({ page }) => {
      await open(page, `${site}${DIAGRAMS}`);
      const plain = page.locator('main figure:not(.diagram)');
      await expect(plain).toHaveCount(1);
      await expect(plain.locator('svg')).toHaveCount(0);
      const img = plain.locator('img');
      await expect(img).toHaveAttribute('src', /\/suggestion-button-[0-9a-f]+\.svg$/);
      await expect(img).toHaveAttribute('alt', /^GitHub's Insert a suggestion button/);
      // No frame.
      await expect(plain).toHaveCSS('border-top-width', '0px');
    });

    test('a diagram that cannot be placed inline is an image in its frame, and the page loads', async ({ page }) => {
      const errors = watchErrors(page);
      await open(page, `${site}${DIAGRAMS}`);
      const t = await tokens(page);
      const shown = page.locator('main figure.diagram:has(> img)');
      await expect(shown).toHaveCount(AS_IMAGES.length);
      for (const [i, { file, alt }] of AS_IMAGES.entries()) {
        const figure = shown.nth(i);
        const img = figure.locator(':scope > img');
        await expect(img).toHaveAttribute('src', file);
        await expect(img).toHaveAttribute('alt', alt);
        await expect(figure.locator('svg')).toHaveCount(0);
        await expect(figure).toHaveCSS('background-color', t[DIAGRAM_FRAME.background]);
        // The browser draws the file.
        await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBeGreaterThan(0);
      }
      expect(errors).toEqual([]);
    });

    test('no two diagrams on a page share an id, and each draws from its own markers', async ({ page }) => {
      await open(page, `${site}${DIAGRAMS}`);
      const { duplicates, foreign, markers } = await page.evaluate(() => {
        const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
        const duplicates = ids.filter((id, i) => ids.indexOf(id) !== i);
        let markers = 0;
        const foreign: string[] = [];
        for (const svg of document.querySelectorAll('main .qm-diagram > svg')) {
          for (const el of svg.querySelectorAll('[marker-end]')) {
            const target = /url\(#([^)]+)\)/.exec(el.getAttribute('marker-end')!)![1];
            markers++;
            if (!svg.querySelector(`[id="${target}"]`)) foreign.push(target);
          }
        }
        return { duplicates, foreign, markers };
      });
      expect(duplicates).toEqual([]);
      expect(foreign).toEqual([]);
      // parts.svg's 4, and reviewing-on-github.svg's 1, twice.
      expect(markers).toBe(6);
    });
  });
}

test.describe('diagrams follow the colour mode', () => {
  test("the reader's toggle recolours a diagram, with no reload", async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: 'light' });
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await open(page, `${SITE}/review-round/`);
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    const light = await nodeAndFlow(page);
    expect(light).toEqual(await expected(page));
    await page.evaluate(() => ((window as any).__notReloaded = true));
    await page.getByRole('button', { name: 'Colour theme: Light' }).click();
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    const dark = await nodeAndFlow(page);
    expect(dark).toEqual(await expected(page));
    expect(dark.node.fill).not.toBe(light.node.fill);
    expect(dark.node.stroke).not.toBe(light.node.stroke);
    expect(dark.flow.stroke).not.toBe(light.flow.stroke);
    // And back.
    await page.getByRole('button', { name: 'Colour theme: Dark' }).click();
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    expect(await nodeAndFlow(page)).toEqual(light);
    expect(await page.evaluate(() => (window as any).__notReloaded)).toBe(true);
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test('a site whose default is dark draws its diagrams dark on the first visit', async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: 'light' });
    const page = await ctx.newPage();
    await open(page, `${DARK_SITE}/review-round/`);
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    const dark = await nodeAndFlow(page);
    expect(dark).toEqual(await expected(page));
    // The dark tokens, not the light ones.
    expect(dark.node.fill).toBe('rgb(15, 40, 56)');
    expect(dark.flow.stroke).toBe('rgb(93, 171, 222)');
    await page.getByRole('button', { name: 'Colour theme: Dark' }).click();
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    const light = await nodeAndFlow(page);
    expect(light).toEqual(await expected(page));
    expect(light.node.fill).toBe('rgb(236, 244, 249)');
    expect(light.flow.stroke).toBe('rgb(0, 114, 188)');
    await ctx.close();
  });

  test('a static page draws its diagrams inline and coloured with scripts off', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto(`${DARK_SITE}/review-round/`);
    const svg = page.locator('main figure.diagram > .qm-diagram > svg');
    await expect(svg).toHaveAttribute('role', 'img');
    await expect(page.locator('main figure.diagram img')).toHaveCount(0);
    // With no class on <html>, as without scripts, the light tokens apply.
    expect(await nodeAndFlow(page)).toEqual({
      node: { fill: 'rgb(236, 244, 249)', stroke: 'rgb(0, 114, 188)' },
      flow: { fill: 'none', stroke: 'rgb(0, 114, 188)' },
    });
    await ctx.close();
  });
});

test.describe('diagrams at 390px', () => {
  test.use({ viewport: { width: 390, height: 900 } });

  for (const { scheme, site } of SCHEMES) {
    test(`in ${scheme} mode, a diagram scrolls inside its frame and the page does not`, async ({ page }) => {
      for (const path of Object.keys(INLINE)) {
        await open(page, `${site}${path}`);
        await page.evaluate(() => document.fonts.ready);
        const [scrollWidth, innerWidth] = await page.evaluate(() => [
          document.documentElement.scrollWidth,
          window.innerWidth,
        ]);
        expect(scrollWidth, `${path} is no wider than the window`).toBeLessThanOrEqual(innerWidth);
        const boxes = page.locator('main figure.diagram > .qm-diagram');
        for (let i = 0; i < (await boxes.count()); i++) {
          const box = boxes.nth(i);
          await expect(box).toHaveCSS('overflow-x', 'auto');
          const m = await box.evaluate((el) => ({
            scrolls: el.scrollWidth > el.clientWidth,
            svg: el.querySelector('svg')!.getBoundingClientRect().width,
            frameRight: el.parentElement!.getBoundingClientRect().right,
          }));
          expect(m.scrolls, `${path}: the diagram scrolls`).toBe(true);
          expect(m.svg).toBe(600);
          expect(m.frameRight).toBeLessThanOrEqual(innerWidth);
          // A keyboard can reach and scroll it.
          await expect(box).toHaveAttribute('role', 'region');
          await expect(box).toHaveAttribute('aria-label', 'Scrollable diagram');
          await expect(box).toHaveAttribute('tabindex', '0');
        }
        // The caption stays in the frame's width rather than scrolling with the diagram.
        const caption = page.locator('main figure.diagram:has(.qm-diagram) > figcaption').first();
        const [captionRight, frameRight] = await caption.evaluate((el) => [
          el.getBoundingClientRect().right,
          el.parentElement!.getBoundingClientRect().right,
        ]);
        expect(captionRight).toBeLessThanOrEqual(frameRight);
      }
    });
  }
});

test.describe('a link to a diagram', () => {
  test("the page's JSON, which previews from other pages fetch, carries its diagrams inline", async ({ request }) => {
    const res = await request.get(`${SITE}${DIAGRAMS.replace(/\/$/, '')}.json`);
    expect(res.status()).toBe(200);
    const body = await res.text();
    // Each diagram image of the page has its sanitised SVG on it.
    expect(body.match(/"diagramSvg"/g)?.length ?? 0).toBeGreaterThanOrEqual(3);
  });

  test('lands on its figure; its preview draws it with ids of its own', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page, `${SITE}${DIAGRAMS}`);
    const figure = page.locator('main figure#fig-diagram-parts');
    await expect(figure).toHaveClass(/\bdiagram\b/);
    // The cross-reference in the text (the caption's number links here too).
    const link = page.locator('main a.hover-link[href="#fig-diagram-parts"]');
    await expect(link).toHaveText('the parts of a diagram');
    await link.hover();
    const preview = page.locator('[data-radix-popper-content-wrapper] figure.diagram .qm-diagram > svg');
    await expect(preview).toBeVisible();
    await expect(preview).toHaveAttribute('aria-label', /^The parts of a diagram\./);
    const { duplicates, previewIds } = await page.evaluate(() => {
      const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
      const previewIds = [...document.querySelectorAll('[data-radix-popper-content-wrapper] [id]')].map((el) => el.id);
      return { duplicates: ids.filter((id, i) => ids.indexOf(id) !== i), previewIds };
    });
    expect(duplicates).toEqual([]);
    // The preview's markers, under a prefix of their own; no second figure id.
    expect(previewIds).toHaveLength(2);
    expect(previewIds.every((id) => /-parts-arrow(-accent)?$/.test(id))).toBe(true);
    // The whole diagram, scaled to fit the preview, rather than cut off at the 600px it keeps in the page.
    const fits = await preview.evaluate((svg) => {
      const box = svg.parentElement!;
      return box.scrollWidth <= box.clientWidth && svg.getBoundingClientRect().width < 600;
    });
    expect(fits).toBe(true);
    await page.mouse.move(0, 0);
    await link.click();
    await expect(figure).toBeInViewport();
    expect(errors).toEqual([]);
  });
});
