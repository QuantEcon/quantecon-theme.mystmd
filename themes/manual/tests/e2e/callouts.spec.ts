import { test, expect, type Locator, type Page } from '@playwright/test';
import { CALLOUT_COLOURS } from '../callout-colours';
import { DARK_SITE, SITE } from './sites';

/**
 * Callouts (the admonition renderer in app/renderers.tsx, styles/callouts.css)
 * on the fixture's element page, elements/callouts.md, in light (the fixture
 * under `myst start`) and in dark (its dark-default static build): each
 * kind's pill, title and colours against the tokens, a callout inside
 * another, the spacing and lists inside a callout, a dropdown, a label, and
 * no overflow on a phone.
 */

const PAGE = '/callouts/';

/**
 * The page's callouts in document order, a callout inside another just after
 * it: kind, pill text and title text (null: none shown).
 */
const CALLOUTS: [kind: string, pill: string | null, title: string | null][] = [
  ['note', 'Note', null],
  ['note', 'Note', 'No sync during initial translation'],
  ['tip', 'Tip', null],
  ['tip', 'Tip', 'If in doubt, ask'],
  ['rule', 'Rule', 'Do not use AI tools'],
  // `{warning}` with `:class: rule`: mystmd's default title, "Warning", is not shown.
  ['rule', 'Rule', null],
  ['warning', 'Warning', null],
  ['important', 'Important', null],
  ['seealso', 'See also', null],
  ['admonition', null, 'Where to ask'],
  ['tip', 'Tip', 'Keep your suggestions in one review'],
  ['note', 'Note', 'When sync starts'],
  // An untitled `{admonition}` with `:class: dropdown`.
  ['admonition', null, 'Details'],
  ['hint', 'Hint', null],
  ['caution', 'Caution', null],
  ['attention', 'Attention', null],
  ['danger', 'Danger', null],
  ['error', 'Error', null],
  // A note inside a rule, and a tip inside an important.
  ['rule', 'Rule', 'Read the preview'],
  ['note', 'Note', null],
  ['important', 'Important', null],
  ['tip', 'Tip', null],
];
const index = (kind: string, title: string | null = null) =>
  CALLOUTS.findIndex(([k, , t]) => k === kind && t === title);

const SCHEMES = [
  { scheme: 'light', site: SITE, bg: 'rgb(251, 252, 253)' },
  { scheme: 'dark', site: DARK_SITE, bg: 'rgb(14, 20, 26)' },
] as const;

/** A transparent background, as the computed style gives it. */
const NONE = 'rgba(0, 0, 0, 0)';

/** Fails the test on any uncaught error, including React hydration errors (#418/#423). */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

/** A callout's box, pill and title row, as computed: two callouts of one kind look the same. */
function look(box: Locator) {
  return box.evaluate((box) => {
    const row = box.querySelector(':scope > .qm-callout__title')!;
    const pill = row.querySelector(':scope > .qm-callout__pill')!;
    const [b, p, r] = [box, pill, row].map((el) => getComputedStyle(el));
    return [b.backgroundColor, b.borderTopColor, b.borderRadius, b.padding, p.color, p.borderColor, p.backgroundColor, r.color];
  });
}

/** Opens a page and waits for React to hydrate it. */
async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForFunction(() => {
    const link = document.querySelector('.qm-skip-link');
    return !!link && Object.keys(link).some((k) => k.startsWith('__reactProps'));
  });
}

/** Each `--qm-*` token's colour in the page's current mode, as a computed style gives it. */
function tokens(page: Page) {
  const names = [...new Set(Object.values(CALLOUT_COLOURS).flatMap((c) => Object.values(c)))];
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

/** What each callout on the page shows, and its computed colours. */
function drawn(page: Page) {
  return page.locator('main .qm-callout').evaluateAll((boxes) =>
    boxes.map((box) => {
      const style = getComputedStyle(box);
      // The callout's own title row, not that of a callout inside it.
      const row = box.querySelector(':scope > .qm-callout__title');
      const pill = row?.querySelector(':scope > .qm-callout__pill') ?? null;
      const name = row?.querySelector(':scope > .qm-callout__name') ?? null;
      return {
        kind: [...box.classList].find((c) => c.startsWith('qm-callout--'))?.slice('qm-callout--'.length),
        pill: pill?.textContent ?? null,
        title: name?.textContent ?? null,
        background: style.backgroundColor,
        border: [style.borderTopColor, style.borderRightColor, style.borderBottomColor, style.borderLeftColor],
        pillColour: pill ? getComputedStyle(pill).color : null,
        pillBackground: pill ? getComputedStyle(pill).backgroundColor : null,
        pillCase: pill ? getComputedStyle(pill).textTransform : null,
        titleColour: row ? getComputedStyle(row).color : null,
      };
    }),
  );
}

for (const { scheme, site, bg } of SCHEMES) {
  test.describe(`callouts in ${scheme} mode`, () => {
    test("each kind shows its pill and title, in its family's colours", async ({ page }) => {
      const errors = watchErrors(page);
      await open(page, `${site}${PAGE}`);
      await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${scheme}\\b`));
      await expect(page.locator('body')).toHaveCSS('background-color', bg);
      const t = await tokens(page);
      expect(await drawn(page)).toEqual(
        CALLOUTS.map(([kind, pill, title]) => {
          const c = CALLOUT_COLOURS[kind];
          return {
            kind,
            pill,
            title,
            background: t[c.background],
            border: Array(4).fill(t[c.border]),
            pillColour: pill ? t[c.pill!] : null,
            pillBackground: pill ? (c.pillBackground ? t[c.pillBackground] : NONE) : null,
            pillCase: pill ? 'uppercase' : null,
            titleColour: t[c.title],
          };
        }),
      );
      expect(errors).toEqual([]);
    });

    test("a rule's title row is in the caution colour; a warning's is in the text colour", async ({ page }) => {
      await open(page, `${site}${PAGE}`);
      const t = await tokens(page);
      const callouts = page.locator('main .qm-callout');
      const rule = callouts.nth(index('rule', 'Do not use AI tools'));
      await expect(rule.locator('.qm-callout__title')).toHaveCSS('color', t['caution']);
      await expect(rule.locator('.qm-callout__name')).toHaveCSS('color', t['caution']);
      await expect(rule.locator('.qm-callout__pill')).toHaveCSS('color', t['caution']);
      const warning = callouts.nth(index('warning'));
      await expect(warning.locator('.qm-callout__title')).toHaveCSS('color', t['fg']);
      await expect(warning.locator('.qm-callout__pill')).toHaveCSS('color', t['caution']);
      // The same tint and border: the title row is what sets the rule apart.
      for (const prop of ['background-color', 'border-top-color']) {
        expect(await rule.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)).toBe(
          await warning.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop),
        );
      }
    });

    test('a titled admonition with `:class: tip` is drawn as a tip', async ({ page }) => {
      await open(page, `${site}${PAGE}`);
      const callouts = page.locator('main .qm-callout');
      const classed = callouts.nth(index('tip', 'Keep your suggestions in one review'));
      await expect(classed).toHaveClass(/\bqm-callout--tip\b/);
      await expect(classed.locator('.qm-callout__pill')).toHaveText('Tip');
      expect(await look(classed)).toEqual(await look(callouts.nth(index('tip'))));
    });

    test("a callout inside another looks as its own kind does, not as the outer one's", async ({ page }) => {
      await open(page, `${site}${PAGE}`);
      const callouts = page.locator('main .qm-callout');
      const inner = page.locator('main .qm-callout .qm-callout');
      await expect(inner).toHaveCount(2);
      // A note inside a rule: not the rule's caution title and pill.
      // A tip inside an important: not the important's filled accent pill.
      for (const [i, kind, outer] of [
        [0, 'note', 'rule'],
        [1, 'tip', 'important'],
      ] as const) {
        await expect(inner.nth(i)).toHaveClass(new RegExp(`\\bqm-callout--${kind}\\b`));
        await expect(inner.nth(i).locator('xpath=../..')).toHaveClass(new RegExp(`\\bqm-callout--${outer}\\b`));
        expect(await look(inner.nth(i))).toEqual(await look(callouts.nth(index(kind))));
      }
    });
  });
}

test.describe('callouts on the page', () => {
  test("no callout carries the stock renderer's markup", async ({ page }) => {
    // The element page, and the fixture pages with a callout in their text.
    for (const [path, count] of [
      [PAGE, CALLOUTS.length],
      ['/', 1],
      ['/review-round/', 1],
      ['/reviewing-on-github/', 1],
    ] as const) {
      await page.goto(path);
      await expect(page.locator('main .qm-callout'), path).toHaveCount(count);
      await expect(page.locator('main [class*="myst-admonition"]'), path).toHaveCount(0);
      // Neither the stock header's icon nor its Tailwind shadow.
      await expect(page.locator('main .qm-callout__title svg'), path).toHaveCount(0);
      for (const box of await page.locator('main .qm-callout').all()) {
        await expect(box, path).toHaveCSS('box-shadow', 'none');
      }
    }
  });

  test('the real rule on a fixture page is drawn as a rule', async ({ page }) => {
    await page.goto('/review-round/');
    const rule = page.locator('main .qm-callout');
    await expect(rule).toHaveClass(/\bqm-callout--rule\b/);
    await expect(rule.locator('.qm-callout__pill')).toHaveText('Rule');
    await expect(rule.locator('.qm-callout__name')).toHaveText('Review by hand');
    await expect(rule).toHaveCSS('background-color', 'rgb(252, 241, 218)');
    await expect(rule.locator('.qm-callout__title')).toHaveCSS('color', 'rgb(122, 74, 0)');
  });

  test("inside a callout: no outer margin on the body's first and last child, the prototype's list indent", async ({
    page,
  }) => {
    await page.goto(PAGE);
    const callouts = page.locator('main .qm-callout');
    const px = (rem: number) => `${rem * 16}px`;
    // The title row, then the body 0.5rem below it, its children 0.5rem apart.
    const rule = callouts.nth(index('rule', 'Do not use AI tools'));
    await expect(rule).toHaveCSS('padding', `${px(0.9)} ${px(1.1)}`);
    await expect(rule.locator('.qm-callout__body')).toHaveCSS('margin-top', px(0.5));
    const paras = rule.locator('.qm-callout__body > p');
    await expect(paras).toHaveCount(2);
    await expect(paras.first()).toHaveCSS('margin-top', '0px');
    await expect(paras.nth(1)).toHaveCSS('margin-top', px(0.5));
    await expect(paras.last()).toHaveCSS('margin-bottom', '0px');
    // A list as the body's only child.
    const list = callouts.nth(index('seealso')).locator('.qm-callout__body > ul');
    await expect(list).toHaveCSS('padding-left', px(1.25));
    await expect(list).toHaveCSS('margin-top', '0px');
    await expect(list).toHaveCSS('margin-bottom', '0px');
    await expect(list.locator('li')).toHaveCount(2);
  });

  test('`:class: dropdown` is a native details element, opened by its title row', async ({ page }) => {
    await open(page, PAGE);
    const dropdown = page.locator('main details.qm-callout--note');
    await expect(dropdown).toHaveCount(1);
    await expect(dropdown).toHaveClass(/\bqm-callout--note\b/);
    const summary = dropdown.locator(':scope > summary.qm-callout__title');
    await expect(summary.locator('.qm-callout__pill')).toHaveText('Note');
    await expect(summary.locator('.qm-callout__name')).toHaveText('When sync starts');
    const body = dropdown.locator('.qm-callout__body');
    await expect(dropdown).not.toHaveAttribute('open');
    await expect(body).toBeHidden();
    await summary.click();
    await expect(dropdown).toHaveAttribute('open', '');
    await expect(body).toBeVisible();
    await expect(body).toContainText('Once an edition is complete');
  });

  test('an untitled plain dropdown opens from a title row of its own, labelled "Details"', async ({ page }) => {
    await open(page, PAGE);
    const dropdown = page.locator('main details.qm-callout--admonition');
    await expect(dropdown).toHaveCount(1);
    const summary = dropdown.locator(':scope > summary');
    await expect(summary).toHaveCount(1);
    await expect(summary).toHaveClass('qm-callout__title');
    await expect(summary).toHaveText('Details');
    await expect(summary.locator('.qm-callout__pill')).toHaveCount(0);
    // The row's own chevron, not the browser's disclosure marker.
    await expect(summary).toHaveCSS('list-style-type', 'none');
    expect(await summary.evaluate((el) => getComputedStyle(el, '::after').borderRightStyle)).toBe('solid');
    const body = dropdown.locator('.qm-callout__body');
    await expect(body).toBeHidden();
    await summary.click();
    await expect(dropdown).toHaveAttribute('open', '');
    await expect(body).toContainText('is in the first line of each draft');
  });

  test('a labelled callout has its label as its id, and a link to it lands on it', async ({ page }) => {
    await open(page, PAGE);
    const rule = page.locator('main .qm-callout').nth(index('rule', 'Do not use AI tools'));
    await expect(rule).toHaveAttribute('id', 'rule-no-ai');
    await expect(page.locator('[id="rule-no-ai"]')).toHaveCount(1);
    const link = page.locator('main a[href="#rule-no-ai"]');
    await expect(link).toHaveText('rule above');
    // The link's hover preview draws the callout again, without a second id.
    await link.hover();
    await expect(page.locator('[data-radix-popper-content-wrapper] .qm-callout--rule')).toBeVisible();
    await expect(page.locator('[id="rule-no-ai"]')).toHaveCount(1);
    await link.click();
    await expect(page).toHaveURL(/#rule-no-ai$/);
    await expect(rule).toBeInViewport();
  });
});

test.describe('callouts at 390px', () => {
  test.use({ viewport: { width: 390, height: 900 } });

  for (const { scheme, site } of SCHEMES) {
    test(`in ${scheme} mode, no callout and nothing on the page is wider than the window`, async ({ page }) => {
      await open(page, `${site}${PAGE}`);
      await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${scheme}\\b`));
      for (const summary of await page.locator('main details.qm-callout > summary').all()) await summary.click();
      await page.evaluate(() => document.fonts.ready);
      const [scrollWidth, innerWidth] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        window.innerWidth,
      ]);
      expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
      for (const box of await page.locator('main .qm-callout').all()) {
        const b = (await box.boundingBox())!;
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width).toBeLessThanOrEqual(innerWidth);
        expect(await box.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      }
    });
  }
});
