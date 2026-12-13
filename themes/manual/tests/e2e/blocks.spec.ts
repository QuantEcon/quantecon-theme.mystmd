import { test, expect, type Locator, type Page } from '@playwright/test';
import { BLOCK_COLOURS, CODE_TOKENS, type BlockColours, type CodeToken } from '../block-colours';
import { DARK_SITE, SITE } from './sites';

/**
 * Procedures and reference blocks (styles/blocks.css, and the list, table
 * and code renderers in app/renderers.tsx) on the fixture's element pages,
 * elements/steps.md and elements/reference.md, in light (the fixture under
 * `myst start`) and in dark (its dark-default static build): step lists,
 * tables, definition lists, code and its syntax colours, keys, block
 * quotes, an epigraph and thematic breaks, against the tokens in
 * tests/block-colours.ts, and no overflow on a phone, where a table's text
 * columns keep their minimum.
 */

const STEPS = '/steps/';
const REFERENCE = '/reference/';

/**
 * The numbers each step list on the steps page shows, in page order. The
 * last list continues the procedure after a note, from 3.
 */
const STEP_NUMBERS = [
  ['1', '2', '3', '4'],
  ['1', '2', '3'],
  ['1', '2', '3'],
  ['1', '2'],
  ['1', '2'],
  ['3', '4'],
];

const SCHEMES = [
  { scheme: 'light', site: SITE },
  { scheme: 'dark', site: DARK_SITE },
] as const;

/** A transparent background, as the computed style gives it. */
const NONE = 'rgba(0, 0, 0, 0)';
const MONO = /^"?IBM Plex Mono"?,/;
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

/** The syntax colours, by the kind of token. */
const CODE: Record<string, CodeToken> = CODE_TOKENS;

/** Each `--qm-*` token the blocks and the syntax colours use, as a computed colour in the page's current mode. */
function tokens(page: Page) {
  const names = [
    ...new Set([
      ...(Object.values(BLOCK_COLOURS) as BlockColours[]).flatMap((c) =>
        [c.text, c.background, c.border, c.tint?.colour].filter((n): n is string => !!n),
      ),
      ...Object.values(CODE).map((c) => c.text),
    ]),
  ];
  return page.evaluate((names) => {
    const probe = document.createElement('span');
    document.body.append(probe);
    const out: Record<string, string> = {};
    for (const name of names) {
      probe.style.color = `var(--qm-${name})`;
      out[name] = getComputedStyle(probe).color;
    }
    probe.remove();
    return out;
  }, names);
}

/** A text column's minimum on a phone (styles/blocks.css): 9em of the table's 15.2px (0.95rem) text. */
const TEXT_COLUMN = 9 * 15.2;
/** True when a computed `min-width` is the text column's minimum, to a tenth of a pixel. */
const isTextColumnMin = (minWidth: string) => Math.abs(parseFloat(minWidth) - TEXT_COLUMN) < 0.05;

/**
 * Each column of a framed table: whether a body cell in it holds text
 * (`qm-cell--text`, from app/blocks.ts), and the width and computed
 * `min-width` of its text cell, else of its first body cell. A cell's width
 * is its column's, as the fixture's tables span no columns.
 */
function columns(frame: Locator) {
  return frame.evaluate((el) => {
    const rows = [...el.querySelector('tbody')!.rows];
    return [...rows[0].cells].map((_, i) => {
      const cells = rows.map((row) => row.cells[i]);
      const cell = cells.find((c) => c.classList.contains('qm-cell--text')) ?? cells[0];
      return {
        text: cell.classList.contains('qm-cell--text'),
        width: cell.getBoundingClientRect().width,
        minWidth: getComputedStyle(cell).minWidth,
      };
    });
  });
}

/**
 * The text each list item's marker shows, as Chromium lays it out, for every
 * list in the page's text: the `::before` of a step list's items (a CSS
 * counter, whose value no DOM API gives) and the `::marker` of any other
 * list's. Read from a DOM snapshot, in page order.
 */
async function renderedMarkers(page: Page) {
  const client = await page.context().newCDPSession(page);
  const { documents, strings } = await client.send('DOMSnapshot.captureSnapshot', { computedStyles: [] });
  await client.detach();
  const { nodes, layout } = documents[0];
  const str = (i: number | undefined) => (i === undefined || i < 0 ? '' : strings[i]);
  const parent = nodes.parentIndex!;
  const name = (n: number) => str(nodes.nodeName![n]);
  const classes = (n: number) => {
    const attrs = nodes.attributes![n] ?? [];
    for (let i = 0; i < attrs.length; i += 2) if (str(attrs[i]) === 'class') return str(attrs[i + 1]).split(/\s+/);
    return [];
  };
  const pseudo = new Map(nodes.pseudoType!.index.map((n, k) => [n, str(nodes.pseudoType!.value[k])]));
  const text = new Map<number, string>();
  layout.nodeIndex.forEach((n, k) => text.set(n, (text.get(n) ?? '') + str(layout.text[k])));
  const inDoc = (n: number): boolean => n >= 0 && (classes(n).includes('qm-doc-body') || inDoc(parent[n]));
  type Entry = { list: string; steps: boolean; before: string[]; marker: string[] };
  const lists: Entry[] = [];
  const byNode = new Map<number, Entry>();
  for (const [n, type] of pseudo) {
    const li = parent[n];
    const list = parent[li];
    if (name(li) !== 'LI' || !inDoc(list)) continue;
    if (!byNode.has(list)) {
      const entry = {
        list: name(list),
        steps: classes(parent[list]).includes('steps'),
        before: [] as string[],
        marker: [] as string[],
      };
      byNode.set(list, entry);
      lists.push(entry);
    }
    if (type === 'before') byNode.get(list)!.before.push(text.get(n) ?? '');
    if (type === 'marker') byNode.get(list)!.marker.push(text.get(n) ?? '');
  }
  return lists;
}

for (const { scheme, site } of SCHEMES) {
  test.describe(`step lists in ${scheme} mode`, () => {
    test('each step shows its number in a round marker on the accent tint', async ({ page }) => {
      const errors = watchErrors(page);
      await open(page, `${site}${STEPS}`, scheme);
      const t = await tokens(page);
      const c = BLOCK_COLOURS.stepMarker;
      const lists = (await renderedMarkers(page)).filter((l) => l.steps);
      expect(lists.map((l) => l.before)).toEqual(STEP_NUMBERS);
      // No list-item marker of their own.
      expect(lists.flatMap((l) => l.marker)).toEqual([]);
      const steps = page.locator('main .steps > ol > li');
      await expect(steps).toHaveCount(STEP_NUMBERS.flat().length);
      const markers = await steps.evaluateAll((items) =>
        items.map((li) => {
          const s = getComputedStyle(li, '::before');
          return [s.content, s.color, s.backgroundColor, s.borderTopColor, s.borderRadius, s.width, s.height];
        }),
      );
      for (const marker of markers) {
        expect(marker).toEqual(['counter(step)', t[c.text], t[c.background], t[c.border], '50%', px(2), px(2)]);
      }
      // Each list keeps its list role where its markers are hidden.
      for (const list of await page.locator('main .steps > ol').all()) {
        await expect(list).toHaveAttribute('role', 'list');
      }
      // The continued list carries its start, and its counter starts there.
      const continued = page.locator('main .steps > ol').last();
      await expect(continued).toHaveAttribute('start', '3');
      await expect(continued).toHaveCSS('counter-reset', 'step 2');
      await expect(page.locator('main .steps > ol').first()).toHaveCSS('counter-reset', 'step 0');
      expect(errors).toEqual([]);
    });

    test('a line joins each marker to the next, and none follows the last step', async ({ page }) => {
      await open(page, `${site}${STEPS}`, scheme);
      const t = await tokens(page);
      for (const list of await page.locator('main .steps > ol').all()) {
        const items = await list.locator(':scope > li').evaluateAll((lis) =>
          lis.map((li) => {
            const box = li.getBoundingClientRect();
            const marker = getComputedStyle(li, '::before');
            const line = getComputedStyle(li, '::after');
            const markerTop = box.top + parseFloat(marker.top);
            return {
              content: line.content,
              colour: line.backgroundColor,
              width: line.width,
              markerTop,
              markerBottom: markerTop + parseFloat(marker.height),
              markerCentre: box.left + parseFloat(marker.left) + parseFloat(marker.width) / 2,
              lineTop: box.top + parseFloat(line.top),
              lineBottom: box.bottom - parseFloat(line.bottom),
              lineCentre: box.left + parseFloat(line.left) + parseFloat(line.width) / 2,
            };
          }),
        );
        const last = items.pop()!;
        expect(last.content).toBe('none');
        for (const [i, item] of items.entries()) {
          expect([item.content, item.colour, item.width]).toEqual(['""', t[BLOCK_COLOURS.stepLine.border], '2px']);
          // From just under this marker to just above the next, centred on both.
          const next = i + 1 < items.length ? items[i + 1] : last;
          expect(item.lineTop).toBeGreaterThan(item.markerBottom);
          expect(item.lineTop - item.markerBottom).toBeLessThan(8);
          expect(item.lineBottom).toBeLessThan(next.markerTop);
          expect(next.markerTop - item.lineBottom).toBeLessThan(4);
          expect(Math.abs(item.lineCentre - item.markerCentre)).toBeLessThan(0.5);
        }
      }
    });
  });
}

test.describe('step lists', () => {
  test("a step's opening bold text is its title, on a line of its own", async ({ page }) => {
    await page.goto(STEPS);
    const titles = page.locator('main .steps > ol > li.qm-li--titled > p:first-child > strong:first-child');
    // Every step but one opens with its title.
    await expect(titles).toHaveCount(STEP_NUMBERS.flat().length - 1);
    for (const title of await titles.all()) {
      await expect(title).toHaveCSS('display', 'block');
      // The text after the title starts on the next line.
      const [bottom, next] = await title.evaluate((strong) => {
        const range = document.createRange();
        range.setStart(strong.nextSibling!, 1);
        range.setEnd(strong.nextSibling!, 2);
        return [strong.getBoundingClientRect().bottom, range.getBoundingClientRect().top];
      });
      expect(next).toBeGreaterThanOrEqual(bottom - 1);
    }
    // A step that does not open with bold text keeps its bold words inline.
    const untitled = page.locator('main .steps > ol > li:not(.qm-li--titled)');
    await expect(untitled).toHaveCount(1);
    await expect(untitled.locator('strong')).toHaveText('Insert a suggestion');
    await expect(untitled.locator('strong')).toHaveCSS('display', 'inline');
  });

  test('a list inside a step keeps ordinary markers and numbers itself', async ({ page }) => {
    await page.goto(STEPS);
    const nested = (await renderedMarkers(page)).filter((l) => !l.steps);
    expect(nested).toEqual([
      { list: 'OL', steps: false, before: [], marker: ['1. ', '2. ', '3. '] },
      { list: 'UL', steps: false, before: [], marker: ['• ', '• ', '• '] },
    ]);
    const ol = page.locator('main .steps > ol > li ol');
    await expect(ol).toHaveAttribute('start', '1');
    await expect(ol).toHaveCSS('list-style-type', 'decimal');
    await expect(page.locator('main .steps > ol > li ul')).toHaveCSS('list-style-type', 'disc');
    // The step after the one with the list carries on from it.
    const step = page.locator('main .steps > ol').nth(1).locator(':scope > li').nth(2);
    await expect(step.locator('strong').first()).toHaveText('Ask if you are still unsure.');
  });

  test("a step's blocks stand apart: a command or a table 0.5rem from the text around it", async ({ page }) => {
    await page.goto(STEPS);
    await page.evaluate(() => document.fonts.ready);
    const steps = page.locator('main .steps > ol').nth(3);
    await expect(steps.locator(':scope > li > .qm-code')).toHaveCount(1);
    await expect(steps.locator(':scope > li > .qm-table')).toHaveCount(1);
    // Every block of a step after its first, in page order, and the space
    // between its top and the bottom of the block before it.
    const gaps = await page.locator('main .steps > ol > li > * + *').evaluateAll((blocks) =>
      blocks.map((block) => {
        const name = ['qm-code', 'qm-table'].find((c) => block.classList.contains(c)) ?? block.tagName.toLowerCase();
        const gap = block.getBoundingClientRect().top - block.previousElementSibling!.getBoundingClientRect().bottom;
        return [name, Math.round(gap * 10) / 10];
      }),
    );
    expect(gaps).toEqual([
      // A list inside a step, 0.4rem below its paragraph, and the paragraph after it.
      ['ol', 6.4],
      ['p', 8],
      ['ul', 6.4],
      // A step in two paragraphs.
      ['p', 8],
      // A command, and a table, each between two paragraphs.
      ['qm-code', 8],
      ['p', 8],
      ['qm-table', 8],
      ['p', 8],
    ]);
  });

  test("code in a table's header cell keeps its case", async ({ page }) => {
    await page.goto(STEPS);
    const th = page.locator('main .steps .qm-table thead th').nth(1);
    // The rendered text: the header's words upper-cased, its code as written.
    await expect(th).toHaveText('FILE IN glossary/', { useInnerText: true });
    await expect(th.locator('code')).toHaveCSS('text-transform', 'none');
    await expect(th.locator('code')).toHaveCSS('letter-spacing', 'normal');
  });
});

test("in a page's body, a code block stands 1.5rem from the text above and below it", async ({ page }) => {
  await page.goto(REFERENCE);
  await page.evaluate(() => document.fonts.ready);
  // The reference page's three code blocks, the last in a captioned figure,
  // each between two paragraphs: the space above each and below each.
  const gaps = await page
    .locator('main .qm-doc-body > :is(.qm-code, figure.fig-code)')
    .evaluateAll((blocks) =>
      blocks.map((block) => {
        const box = block.getBoundingClientRect();
        const before = block.previousElementSibling!;
        const after = block.nextElementSibling!;
        const above = box.top - before.getBoundingClientRect().bottom;
        const below = after.getBoundingClientRect().top - box.bottom;
        return [before.tagName, Math.round(above * 10) / 10, after.tagName, Math.round(below * 10) / 10];
      }),
    );
  expect(gaps).toEqual([
    ['P', 24, 'P', 24],
    ['P', 24, 'P', 24],
    ['P', 24, 'P', 24],
  ]);
  // A thematic break straight after a code block keeps its own 2rem. The
  // fixture has none, so the pair is added to the page's body and removed.
  const breakTop = await page.locator('main .qm-doc-body').evaluate((body) => {
    const code = document.createElement('div');
    code.className = 'qm-code';
    const hr = document.createElement('hr');
    body.append(code, hr);
    const top = getComputedStyle(hr).marginTop;
    code.remove();
    hr.remove();
    return top;
  });
  expect(breakTop).toBe('32px');
});

for (const { scheme, site } of SCHEMES) {
  test.describe(`reference blocks in ${scheme} mode`, () => {
    test('a table sits in a framed box, with its header row uppercase on the surface', async ({ page }) => {
      const errors = watchErrors(page);
      await open(page, `${site}${REFERENCE}`, scheme);
      const t = await tokens(page);
      const frames = page.locator('main .qm-table');
      await expect(frames).toHaveCount(2);
      for (const frame of await frames.all()) {
        await expect(frame).toHaveCSS('overflow-x', 'auto');
        await expect(frame).toHaveCSS('border-top', `1px solid ${t[BLOCK_COLOURS.table.border]}`);
        await expect(frame).toHaveCSS('border-bottom', `1px solid ${t[BLOCK_COLOURS.table.border]}`);
        await expect(frame).toHaveCSS('border-radius', '10px');
        // The header row in the head, the rest in the body.
        await expect(frame.locator('thead tr')).toHaveCount(1);
        await expect(frame.locator('tbody th')).toHaveCount(0);
        await expect(frame.locator('tbody tr')).toHaveCount(4);
        // The table fills its frame, the captioned one included, and its
        // cells take the theme's padding, not upstream's.
        const table = frame.locator('> table');
        await expect(table).toHaveCSS('margin-top', '0px');
        const [box, head] = [(await frame.boundingBox())!, (await frame.locator('thead').boundingBox())!];
        expect(head.y - box.y).toBeLessThanOrEqual(1);
        const pads = await frame
          .locator('th, td')
          .evaluateAll((cells) => [...new Set(cells.map((c) => getComputedStyle(c).padding))]);
        expect(pads).toEqual(['9.6px 13.6px']);
        // No tint under the pointer.
        const cell = frame.locator('tbody td').first();
        await cell.hover();
        await expect(cell).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        for (const th of await frame.locator('thead th').all()) {
          await expect(th).toHaveCSS('text-transform', 'uppercase');
          await expect(th).toHaveCSS('background-color', t[BLOCK_COLOURS.tableHeader.background]);
          await expect(th).toHaveCSS('color', t[BLOCK_COLOURS.tableHeader.text]);
          await expect(th).toHaveCSS('text-align', 'start');
        }
        // A rule under every row but the last.
        const rules = await frame
          .locator('tr')
          .evaluateAll((rows) => rows.map((r) => getComputedStyle(r.lastElementChild!).borderBottomWidth));
        expect(rules).toEqual(['1px', '1px', '1px', '1px', '0px']);
      }
      expect(errors).toEqual([]);
    });

    test("a table's caption stands above its frame", async ({ page }) => {
      await open(page, `${site}${REFERENCE}`, scheme);
      const t = await tokens(page);
      const figure = page.locator('main figure.fig-table');
      await expect(figure).toHaveAttribute('id', 'tbl-pr-sections');
      const caption = figure.locator('> figcaption');
      await expect(caption).toHaveText(/^Table\s1:\s*The sections of a review pull request.s description$/);
      await expect(caption).toHaveCSS('color', t[BLOCK_COLOURS.tableCaption.text]);
      await expect(caption).toHaveCSS('font-size', '14px');
      const [c, f] = [(await caption.boundingBox())!, (await figure.locator('.qm-table').boundingBox())!];
      expect(c.y + c.height).toBeLessThanOrEqual(f.y);
      expect(f.y - (c.y + c.height)).toBeLessThan(16);
    });

    test('a definition list has bold terms, each followed by its definition', async ({ page }) => {
      await open(page, `${site}${REFERENCE}`, scheme);
      const t = await tokens(page);
      const dl = page.locator('main dl');
      await expect(dl.locator('dt')).toHaveText(['Meaning', 'Term', 'Preference', 'Question']);
      const pairs = await dl.locator('dt').evaluateAll((terms) =>
        terms.map((dt) => {
          const dd = dt.nextElementSibling!;
          const style = getComputedStyle(dt);
          return {
            next: dd.tagName,
            weight: Number(style.fontWeight),
            colour: [style.color, getComputedStyle(dt.querySelector('strong') ?? dt).color],
            below: dd.getBoundingClientRect().top >= dt.getBoundingClientRect().bottom - 1,
            indent: dd.getBoundingClientRect().left - dt.getBoundingClientRect().left,
          };
        }),
      );
      for (const pair of pairs) {
        expect(pair).toEqual({
          next: 'DD',
          weight: 720,
          colour: [t[BLOCK_COLOURS.term.text], t[BLOCK_COLOURS.term.text]],
          below: true,
          indent: 0,
        });
      }
      // A definition in two paragraphs.
      await expect(dl.locator('dd').nth(2).locator('> p')).toHaveCount(2);
    });

    test('a code block sits in the frame, in the mono face on the code background', async ({ page }) => {
      await open(page, `${site}${REFERENCE}`, scheme);
      const t = await tokens(page);
      const c = BLOCK_COLOURS.code;
      const blocks = page.locator('main .qm-code');
      await expect(blocks).toHaveCount(3);
      for (const block of await blocks.all()) {
        await expect(block).toHaveCSS('background-color', t[c.background]);
        for (const side of ['top', 'right', 'bottom', 'left']) {
          await expect(block).toHaveCSS(`border-${side}`, `1px solid ${t[c.border]}`);
        }
        await expect(block).toHaveCSS('border-radius', '10px');
        await expect(block).toHaveCSS('box-shadow', 'none');
        // The highlighter's body and <pre> let the frame's background show.
        await expect(block.locator('.myst-code-body')).toHaveCSS('background-color', NONE);
        await expect(block.locator('.myst-code-body')).toHaveCSS('padding', `${px(0.95)} ${px(1.1)}`);
        const pre = block.locator('pre');
        await expect(pre).toHaveCSS('background-color', NONE);
        await expect(pre).toHaveCSS('font-family', MONO);
        await expect(pre).toHaveCSS('color', t[c.text]);
        await expect(pre).toHaveCSS('font-size', px(0.9));
      }
    });

    test("a code block's tokens take the syntax colours, and a Python block is in more than one colour", async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await open(page, `${site}${REFERENCE}`, scheme);
      const t = await tokens(page);
      const blocks = page.locator('main .qm-code');
      await expect(blocks).toHaveCount(3);
      // The highlighter marks the tokens once the page has loaded, loading
      // each block's grammar as it goes.
      for (const block of await blocks.all()) {
        await expect(block.locator('[class*="hljs-"]').first()).toBeAttached();
      }
      const spans = await page.locator('main .qm-code [class*="hljs-"]').evaluateAll((els) =>
        els.map((s) => {
          const style = getComputedStyle(s);
          return {
            kinds: [...s.classList].filter((c) => c.startsWith('hljs-')).map((c) => c.slice('hljs-'.length)),
            text: s.textContent,
            look: [style.color, style.fontWeight, style.fontStyle],
          };
        }),
      );
      // A span carries the classes of the kinds around it before its own: it
      // takes the colour of the last one the palette colours, else the
      // code's own, 500 where any of them is set in 500, and italic where
      // any of them is italic.
      for (const { kinds, text, look } of spans) {
        const listed = kinds.filter((k) => k in CODE);
        const own = listed.at(-1);
        const weight = listed.some((k) => CODE[k].weight) ? '500' : '400';
        const style = listed.some((k) => CODE[k].style) ? 'italic' : 'normal';
        expect(look, `${kinds.join(' ')} "${text}"`).toEqual([
          t[own ? CODE[own].text : BLOCK_COLOURS.code.text],
          weight,
          style,
        ]);
      }
      // The kinds the fixture's Python and shell blocks show.
      expect([...new Set(spans.flatMap((s) => s.kinds))].sort()).toEqual([
        'built_in',
        'comment',
        'keyword',
        'number',
        'string',
      ]);
      // The first block, in Python: its keywords, comment, number and string
      // are each in their own colour, none of them the code's.
      const python = blocks.first();
      await expect(python).toContainText('import numpy as np');
      const colours = await python
        .locator('[class*="hljs-"]')
        .evaluateAll((els) => [...new Set(els.map((s) => getComputedStyle(s).color))]);
      expect(colours.length).toBeGreaterThan(1);
      expect(colours.sort()).toEqual(
        ['keyword', 'comment', 'number', 'string'].map((kind) => t[CODE[kind].text]).sort(),
      );
      expect(colours).not.toContain(t[BLOCK_COLOURS.code.text]);
      expect(errors).toEqual([]);
    });

    test("a code block's file name, line numbers and caption", async ({ page }) => {
      await open(page, `${site}${REFERENCE}`, scheme);
      const t = await tokens(page);
      const figure = page.locator('main figure.fig-code');
      const block = figure.locator('.qm-code');
      const filename = block.locator('.myst-code-filename-title');
      await expect(filename).toHaveText('lectures/python_by_example.md');
      await expect(filename).toHaveCSS('color', t[BLOCK_COLOURS.filename.text]);
      await expect(filename).toHaveCSS('font-family', MONO);
      await expect(filename.locator('..')).toHaveCSS('background-color', t[BLOCK_COLOURS.filename.background]);
      const numbers = block.locator('.react-syntax-highlighter-line-number');
      await expect(numbers).toHaveText(['1', '2', '3']);
      for (const n of await numbers.all()) await expect(n).toHaveCSS('color', t[BLOCK_COLOURS.lineNumber.text]);
      // The emphasised line, under the accent's tint across the whole line,
      // its number and code included: the pair the contrast test mixes.
      const emphasised = block.locator('[data-highlight="true"]');
      await expect(emphasised).toHaveCount(1);
      const { tint } = BLOCK_COLOURS.emphasisedLineNumber;
      expect(BLOCK_COLOURS.emphasisedLine.tint).toEqual(tint);
      await expect(emphasised.locator('.react-syntax-highlighter-line-number')).toHaveCSS(
        'color',
        t[BLOCK_COLOURS.emphasisedLineNumber.text],
      );
      await expect(emphasised).toHaveCSS('color', t[BLOCK_COLOURS.emphasisedLine.text]);
      const overlay = await emphasised.evaluate((line) => {
        const s = getComputedStyle(line, '::after');
        const box = line.getBoundingClientRect();
        const number = line.querySelector('.react-syntax-highlighter-line-number')!.getBoundingClientRect();
        const left = box.left + parseFloat(s.left);
        return {
          colour: s.backgroundColor,
          opacity: s.opacity,
          coversNumber: left <= number.left,
          coversLine: left + parseFloat(s.width) >= box.right,
        };
      });
      expect(overlay).toEqual({
        colour: t[tint.colour],
        opacity: String(tint.opacity),
        coversNumber: true,
        coversLine: true,
      });
      const caption = figure.locator('> figcaption');
      await expect(caption).toHaveText('A code cell with its comment translated into Japanese.');
      await expect(caption).toHaveCSS('color', t[BLOCK_COLOURS.tableCaption.text]);
      const [b, c] = [(await block.boundingBox())!, (await caption.boundingBox())!];
      expect(c.y).toBeGreaterThanOrEqual(b.y + b.height);
    });

    test('inline code and keys are in the mono face, and a key has its deeper bottom border', async ({ page }) => {
      await open(page, `${site}${REFERENCE}`, scheme);
      const t = await tokens(page);
      const inline = page.locator('main .qm-doc-body p > code');
      await expect(inline.first()).toBeVisible();
      for (const code of await inline.all()) {
        await expect(code).toHaveCSS('font-family', MONO);
        await expect(code).toHaveCSS('background-color', t[BLOCK_COLOURS.inlineCode.background]);
        await expect(code).toHaveCSS('border-top', `1px solid ${t[BLOCK_COLOURS.inlineCode.border]}`);
        await expect(code).toHaveCSS('color', t[BLOCK_COLOURS.inlineCode.text]);
      }
      // Inside a link, code takes the link's colour.
      const linked = page.locator('main .qm-doc-body p a code');
      await expect(linked).toHaveText('glossary/ml.json');
      await expect(linked).toHaveCSS('color', t[BLOCK_COLOURS.linkedCode.text]);
      const keys = page.locator('main kbd');
      await expect(keys).toHaveText(['Ctrl', 'G', 'Command', 'G']);
      for (const key of await keys.all()) {
        await expect(key).toHaveCSS('font-family', MONO);
        await expect(key).toHaveCSS('background-color', t[BLOCK_COLOURS.kbd.background]);
        await expect(key).toHaveCSS('border-top', `1px solid ${t[BLOCK_COLOURS.kbd.border]}`);
        await expect(key).toHaveCSS('border-bottom', `2px solid ${t[BLOCK_COLOURS.kbd.border]}`);
        await expect(key).toHaveCSS('box-shadow', 'none');
      }
    });

    test('a block quote has a rule at its start and muted text, an epigraph too with its attribution under it; a thematic break is a rule', async ({ page }) => {
      await open(page, `${site}${REFERENCE}`, scheme);
      const t = await tokens(page);
      const quote = page.locator('main .qm-doc-body > blockquote');
      await expect(quote).toHaveCount(1);
      await expect(quote).toHaveCSS('border-left', `3px solid ${t[BLOCK_COLOURS.quote.border]}`);
      await expect(quote).toHaveCSS('border-right-width', '0px');
      await expect(quote).toHaveCSS('padding-left', px(1));
      await expect(quote).toHaveCSS('margin-left', '0px');
      for (const p of await quote.locator('p').all()) {
        await expect(p).toHaveCSS('color', t[BLOCK_COLOURS.quote.text]);
        await expect(p).toHaveCSS('font-style', 'normal');
      }
      // An `{epigraph}`: a figure whose quotation is drawn as the block
      // quote is, with its attribution under it, small and muted.
      const epigraph = page.locator('main .qm-doc-body > figure.fig-quote.epigraph');
      await expect(epigraph).toHaveCount(1);
      const words = epigraph.locator('> blockquote');
      await expect(words).toHaveCSS('border-left', `3px solid ${t[BLOCK_COLOURS.quote.border]}`);
      await expect(words).toHaveCSS('padding-left', px(1));
      await expect(words.locator('p')).toHaveText(/^QuantEcon writes its lecture series/);
      await expect(words.locator('p')).toHaveCSS('color', t[BLOCK_COLOURS.quote.text]);
      const attribution = epigraph.locator('> figcaption');
      // mystmd sets the apostrophe as a typographic one.
      await expect(attribution).toHaveText(/^From Translating QuantEcon lectures, this manual.s first page$/);
      await expect(attribution).toHaveCSS('margin-top', px(0.4));
      await expect(attribution).toHaveCSS('text-align', 'right');
      const source = attribution.locator('p');
      await expect(source).toHaveCSS('color', t[BLOCK_COLOURS.attribution.text]);
      await expect(source).toHaveCSS('font-size', '14px');
      await expect(source.getByRole('link', { name: 'Translating QuantEcon lectures' })).toHaveCSS('color', t.accent);
      const [q, a] = [(await words.boundingBox())!, (await attribution.boundingBox())!];
      expect(a.y).toBeGreaterThanOrEqual(q.y + q.height);
      const hr = page.locator('main .qm-doc-body > hr');
      await expect(hr).toHaveCSS('border-top', `1px solid ${t[BLOCK_COLOURS.break.border]}`);
      await expect(hr).toHaveCSS('border-bottom-width', '0px');
      await expect(hr).toHaveCSS('margin-top', px(2));
    });

    test("a formula shows once: KaTeX's typeset copy, in KaTeX's faces and the text's colour, with its MathML copy hidden", async ({ page }) => {
      await open(page, `${site}${REFERENCE}`, scheme);
      await page.evaluate(() => document.fonts.ready);
      const t = await tokens(page);
      const formulas = page.locator('main .qm-doc-body .katex');
      // The inline formula and the display one.
      await expect(formulas).toHaveCount(2);
      for (const formula of await formulas.all()) {
        const typeset = formula.locator('> .katex-html');
        await expect(typeset).toBeVisible();
        expect((await typeset.boundingBox())!.width).toBeGreaterThan(20);
        // The copy for screen readers is clipped to a pixel, as KaTeX's
        // stylesheet does it; without that stylesheet it shows as a second,
        // unstyled formula.
        const mathml = formula.locator('> .katex-mathml');
        await expect(mathml).toHaveCount(1);
        await expect(mathml).toHaveCSS('position', 'absolute');
        await expect(mathml).toHaveCSS('overflow', 'hidden');
        const box = (await mathml.boundingBox())!;
        expect(box.width).toBeLessThanOrEqual(1);
        expect(box.height).toBeLessThanOrEqual(1);
        expect(await formula.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/KaTeX_/);
        // It takes the text colour, --qm-fg, in both modes.
        expect(await formula.evaluate((el) => getComputedStyle(el).color)).toEqual(t.fg);
      }
    });
  });
}

test.describe('definition lists on the vocabulary page', () => {
  test('every term is bold, in the text colour, and followed by its definition', async ({ page }) => {
    await page.goto('/vocabulary/');
    const terms = page.locator('main dt');
    expect(await terms.count()).toBeGreaterThan(20);
    const looks = await terms.evaluateAll((dts) =>
      dts.map((dt) => [
        getComputedStyle(dt).fontWeight,
        getComputedStyle(dt).color,
        getComputedStyle(dt.querySelector('strong') ?? dt).color,
        dt.nextElementSibling?.tagName,
      ]),
    );
    for (const look of looks) expect(look).toEqual(['720', 'rgb(22, 32, 42)', 'rgb(22, 32, 42)', 'DD']);
  });
});

test.describe('blocks at 390px', () => {
  test.use({ viewport: { width: 390, height: 900 } });

  for (const { scheme, site } of SCHEMES) {
    test(`in ${scheme} mode, the wide table scrolls inside its frame and the pages do not`, async ({ page }) => {
      for (const path of [STEPS, REFERENCE]) {
        await open(page, `${site}${path}`, scheme);
        await page.evaluate(() => document.fonts.ready);
        const [scrollWidth, innerWidth] = await page.evaluate(() => [
          document.documentElement.scrollWidth,
          window.innerWidth,
        ]);
        expect(scrollWidth, path).toBeLessThanOrEqual(innerWidth);
      }
      const frame = page.locator('main .qm-table').first();
      await expect(frame).toHaveCSS('overflow-x', 'auto');
      expect(await frame.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
      const box = (await frame.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(390);
      // A frame that scrolls is a named region in the tab order, so a
      // keyboard can scroll it.
      await expect(frame).toHaveAttribute('role', 'region');
      await expect(frame).toHaveAttribute('tabindex', '0');
      await expect(frame).toHaveAttribute('aria-label', 'Scrollable table');
      // Every code block, and the steps' markers, stay inside the window.
      for (const block of await page.locator('main .qm-code').all()) {
        const b = (await block.boundingBox())!;
        expect(b.x + b.width).toBeLessThanOrEqual(390);
      }
    });

    test(`in ${scheme} mode, each text column keeps its minimum: the list table scrolls, the page does not`, async ({
      page,
    }) => {
      await open(page, `${site}${REFERENCE}`, scheme);
      await page.evaluate(() => document.fonts.ready);
      const frame = page.locator('main figure.fig-table .qm-table');
      // Each of the list table's three columns holds text, and none is
      // narrower than the minimum, its padding included.
      const cols = await columns(frame);
      expect(cols.map((c) => c.text)).toEqual([true, true, true]);
      for (const [i, col] of cols.entries()) {
        expect(isTextColumnMin(col.minWidth), `column ${i + 1}: min-width ${col.minWidth}`).toBe(true);
        expect(col.width, `column ${i + 1}`).toBeGreaterThanOrEqual(TEXT_COLUMN - 0.5);
      }
      // So the table is wider than its frame, which scrolls, and the page
      // does not.
      expect(await frame.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
      await expect(frame).toHaveAttribute('role', 'region');
      const [scrollWidth, innerWidth] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        window.innerWidth,
      ]);
      expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
    });

    test(`in ${scheme} mode, a column of code or of short values takes no minimum`, async ({ page }) => {
      // The pipe table's middle column holds only code.
      await open(page, `${site}${REFERENCE}`, scheme);
      const cols = await columns(page.locator('main .qm-table').first());
      expect(cols.map((c) => c.text)).toEqual([true, false, true]);
      expect(isTextColumnMin(cols[1].minWidth), `min-width ${cols[1].minWidth}`).toBe(false);
      // The steps page's table, a language and its file, holds no text, and
      // still fits inside its step.
      await open(page, `${site}${STEPS}`, scheme);
      await page.evaluate(() => document.fonts.ready);
      const frame = page.locator('main .steps .qm-table');
      await expect(frame).toHaveCount(1);
      expect((await columns(frame)).map((c) => c.text)).toEqual([false, false]);
      expect(await frame.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    });

    test(`in ${scheme} mode, a code block that scrolls shows its focus ring, around its frame`, async ({ page }) => {
      for (const path of [STEPS, REFERENCE]) {
        await open(page, `${site}${path}`, scheme);
        const t = await tokens(page);
        // The stock CodeBlock makes the body of a code block wider than its
        // frame a region in the tab order.
        const body = page.locator('main .qm-code > .myst-code-body[role="region"]').first();
        await expect(body).toHaveAttribute('tabindex', '0');
        await body.focus();
        expect(await body.evaluate((el) => el.matches(':focus-visible')), path).toBe(true);
        const frame = body.locator('..');
        await expect(frame).toHaveCSS('outline', `2px solid ${t.accent}`);
        await expect(frame).toHaveCSS('outline-offset', '2px');
        // The body's own ring, which the frame would clip, is not drawn.
        await expect(body).toHaveCSS('outline-style', 'none');
        // No ancestor that clips its content cuts into the ring.
        const clipped = await frame.evaluate((el) => {
          const ring = el.getBoundingClientRect();
          const [top, right, bottom, left] = [ring.top - 4, ring.right + 4, ring.bottom + 4, ring.left - 4];
          const cuts: string[] = [];
          for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
            const s = getComputedStyle(a);
            if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
            const box = a.getBoundingClientRect();
            const inner = {
              top: box.top + parseFloat(s.borderTopWidth),
              right: box.right - parseFloat(s.borderRightWidth),
              bottom: box.bottom - parseFloat(s.borderBottomWidth),
              left: box.left + parseFloat(s.borderLeftWidth),
            };
            if (top < inner.top || right > inner.right || bottom > inner.bottom || left < inner.left) {
              cuts.push(`${a.tagName}.${a.className}`);
            }
          }
          return cuts;
        });
        expect(clipped, path).toEqual([]);
      }
    });
  }
});

test('a text column takes its minimum below 600px only', async ({ page }) => {
  for (const [width, applies] of [
    [599, true],
    [600, false],
    [1280, false],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await open(page, `${SITE}${REFERENCE}`, 'light');
    const mins = await page
      .locator('main .qm-table tbody .qm-cell--text')
      .evaluateAll((cells) => [...new Set(cells.map((cell) => getComputedStyle(cell).minWidth))]);
    expect(mins.length, `${width}px`).toBeGreaterThan(0);
    expect(mins.map(isTextColumnMin), `${width}px: ${mins.join(', ')}`).toEqual(mins.map(() => applies));
  }
});

test('at 1280px, a table that fits the column is not a scrolling region', async ({ page }) => {
  await open(page, `${SITE}${REFERENCE}`, 'light');
  for (const frame of await page.locator('main .qm-table').all()) {
    expect(await frame.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await expect(frame).not.toHaveAttribute('role');
    await expect(frame).not.toHaveAttribute('tabindex');
  }
});
