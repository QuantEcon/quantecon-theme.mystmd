import { test, expect, type APIRequestContext, type Page } from '@playwright/test';
import { DARK_SITE, MISSPELT_SITE, NO_LEDE, SITE } from './sites';

/**
 * Page dates and the "What's changed" page: a page's frontmatter `date`
 * under its lede as "Last updated" (app/date.ts, app/components/ManualPage.tsx,
 * styles/document.css), nothing on a page without one, even though mystmd
 * gives it the project's date (tests/fixture/myst.yml.in), and the
 * fixture's hand-written "What's changed" page (tests/fixture/changes.md),
 * reached from the footer. In light (the fixture under `myst start`) and in
 * dark (its dark-default static build), and in the HTML as served, without
 * scripts. Then, on MISSPELT_SITE, the header of a page with no `date` at
 * all, and of a dated page with no lede.
 */

const SCHEMES = [
  { scheme: 'light', site: SITE },
  { scheme: 'dark', site: DARK_SITE },
] as const;

/** The fixture's `project.date`, which no page sets as its own. */
const PROJECT_DATE = '2026-10-01';

/** Pages with no `date` of their own. */
const UNDATED = ['/callouts/', '/steps/', '/reference/', '/diagrams/', '/cards/'];

/** The "What's changed" page's sections, newest first, with how many entries each lists. */
const CHANGES = [
  { date: '2026-10-23', entries: 2 },
  { date: '2026-10-21', entries: 1 },
  { date: '2026-10-19', entries: 1 },
  { date: '2026-10-14', entries: 1 },
  { date: '2026-10-06', entries: 5 },
  { date: '2026-10-05', entries: 6 },
];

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

/** A `--qm-*` token as a computed colour in the page's current mode. */
function token(page: Page, name: string) {
  return page.evaluate((name) => {
    const probe = document.createElement('span');
    probe.style.color = `var(--qm-${name})`;
    document.body.append(probe);
    const colour = getComputedStyle(probe).color;
    probe.remove();
    return colour;
  }, name);
}

const header = (page: Page) => page.locator('main article header.qm-doc-header');

for (const { scheme, site } of SCHEMES) {
  test.describe(`in ${scheme}`, () => {
    test('a page with a date shows "Last updated" under its lede, muted', async ({ page }) => {
      const errors = watchErrors(page);
      await open(page, `${site}/review-round/`, scheme);
      const meta = header(page).locator('.qm-page-meta');
      await expect(meta).toHaveCount(1);
      await expect(meta).toHaveText('Last updated 2026-10-06');
      const time = meta.locator('time');
      await expect(time).toHaveAttribute('datetime', '2026-10-06');
      await expect(time).toHaveText('2026-10-06');
      // Straight after the lede, as the header's last line, and below it.
      await expect(header(page).locator('.qm-lede + .qm-page-meta:last-child')).toHaveCount(1);
      const lede = await header(page).locator('.qm-lede').boundingBox();
      const line = await meta.boundingBox();
      expect(line!.y).toBeGreaterThanOrEqual(lede!.y + lede!.height);
      // The prototype's `.page-meta`: muted, the small step, tabular figures.
      await expect(meta).toHaveCSS('color', await token(page, 'muted'));
      await expect(time).toHaveCSS('color', await token(page, 'muted'));
      await expect(meta).toHaveCSS('font-size', '14px');
      await expect(meta).toHaveCSS('font-variant-numeric', 'tabular-nums');
      await expect(meta).toHaveCSS('margin-top', '0px');
      await expect(meta).toHaveCSS('margin-bottom', '0px');
      expect(errors).toEqual([]);
    });

    test('a page without a date of its own shows none', async ({ page }) => {
      const errors = watchErrors(page);
      for (const path of UNDATED) {
        await open(page, `${site}${path}`, scheme);
        await expect(header(page).locator('h1')).toBeVisible();
        await expect(page.locator('.qm-page-meta')).toHaveCount(0);
        await expect(header(page).locator('time')).toHaveCount(0);
        // The lede stays the header's last line.
        await expect(header(page).locator('.qm-lede:last-child')).toHaveCount(1);
      }
      expect(errors).toEqual([]);
    });

    test('the footer\'s "What\'s changed" link reaches the page', async ({ page }) => {
      const errors = watchErrors(page);
      await open(page, `${site}/review-round/`, scheme);
      await page.getByRole('contentinfo').getByRole('link', { name: /What.s changed/ }).click();
      await expect(page).toHaveURL(/\/changes\/?$/);
      await expect(header(page).locator('h1')).toHaveText("What's changed");
      await expect(header(page).locator('.qm-page-meta')).toHaveText('Last updated 2026-10-23');
      expect(errors).toEqual([]);
    });

    test('"What\'s changed" lists its dated sections, newest first', async ({ page }) => {
      const errors = watchErrors(page);
      await open(page, `${site}/changes/`, scheme);
      await expect(header(page).locator('.qm-eyebrow')).toHaveText('Reference');
      await expect(header(page).locator('.qm-lede')).toHaveText(/^Changes to this manual, newest first\./);
      // Each section: its h2, the prototype's id, and the entries of the
      // lists up to the next h2, each with its bold lead and its links.
      const sections = await page.locator('main .qm-doc-body').evaluate((body) =>
        [...body.querySelectorAll(':scope > h2')].map((h2) => {
          const entries: { lead: string; links: number }[] = [];
          for (let el = h2.nextElementSibling; el && el.tagName !== 'H2'; el = el.nextElementSibling) {
            if (el.tagName !== 'UL') continue;
            for (const li of el.children) {
              const first = li.firstElementChild?.tagName === 'P' ? li.firstElementChild : li;
              const lead = first.firstElementChild;
              entries.push({
                lead: lead?.tagName === 'STRONG' && first.firstChild === lead ? lead.textContent ?? '' : '',
                links: li.querySelectorAll('a[href]').length,
              });
            }
          }
          return { id: h2.id, title: h2.querySelector('.heading-text')?.textContent ?? '', entries };
        }),
      );
      expect(sections.map((s) => s.title)).toEqual(CHANGES.map((c) => c.date));
      expect(sections.map((s) => s.id)).toEqual(CHANGES.map((c) => `changes-${c.date}`));
      expect(sections.map((s) => s.entries.length)).toEqual(CHANGES.map((c) => c.entries));
      for (const { entries } of sections) {
        for (const entry of entries) {
          expect(entry.lead).not.toBe('');
          expect(entry.links).toBeGreaterThan(0);
        }
      }
      await expect(page.locator('main .qm-doc-body strong').first()).toHaveCSS('font-weight', '720');
      // The earliest section opens with a line before its list.
      await expect(page.locator('main .qm-doc-body > h2#changes-2026-10-05 + p')).toHaveText(
        'First draft of the manual.',
      );
      expect(errors).toEqual([]);
    });

    test('a link to a page from "What\'s changed" lands on its section', async ({ page }) => {
      const errors = watchErrors(page);
      await open(page, `${site}/changes/`, scheme);
      await page.locator('main .qm-doc-body').getByRole('link', { name: 'Or commit your changes' }).click();
      await expect(page).toHaveURL(/\/reviewing-on-github\/?#committing-changes$/);
      await expect(page.locator('h2#committing-changes')).toBeInViewport();
      expect(errors).toEqual([]);
    });
  });
}

test('with scripts off, the date line is in the page as served', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  // The theme's server, under `myst start`, and its static export.
  for (const site of [SITE, DARK_SITE]) {
    for (const [path, date] of [
      ['/review-round/', '2026-10-06'],
      ['/changes/', '2026-10-23'],
    ]) {
      await page.goto(`${site}${path}`);
      const meta = header(page).locator('.qm-lede + .qm-page-meta:last-child');
      await expect(meta, `${site}${path}`).toHaveText(`Last updated ${date}`);
      await expect(meta.locator('time')).toHaveAttribute('datetime', date);
    }
    for (const path of UNDATED) {
      await page.goto(`${site}${path}`);
      await expect(header(page).locator('h1'), `${site}${path}`).toBeVisible();
      await expect(page.locator('.qm-page-meta')).toHaveCount(0);
      await expect(header(page).locator('.qm-lede:last-child')).toHaveCount(1);
    }
  }
  await ctx.close();
});

test("an undated page's JSON carries the project's date, which it does not show", async ({ request }) => {
  // mystmd fills the page's `date` from myst.yml's `project`; the manifest
  // carries the project's own, which is how the theme tells them apart.
  const page = await (await request.get(`${SITE}/callouts.json`)).json();
  expect(page.frontmatter.date).toBe(PROJECT_DATE);
  const dated = await (await request.get(`${SITE}/review-round.json`)).json();
  expect(dated.frontmatter.date).toBe('2026-10-06');
});

/** A page's JSON on a site, from the page's path. */
async function pageJson(request: APIRequestContext, site: string, path: string) {
  return (await request.get(`${site}${path.replace(/\/$/, '')}.json`)).json();
}

// MISSPELT_SITE is built with no project `date`, so a page that sets none
// has no `date` at all, and with NO_LEDE's page stripped of its `subtitle`
// (playwright.config.ts, tests/serve.sh).
test.describe('a site whose myst.yml sets no date', () => {
  test('a page that sets no date has none in its JSON, and shows none', async ({ page, request }) => {
    const errors = watchErrors(page);
    for (const path of UNDATED) {
      const json = await pageJson(request, MISSPELT_SITE, path);
      expect(json.frontmatter.title, path).toBeTruthy();
      expect(json.frontmatter, path).not.toHaveProperty('date');
      await open(page, `${MISSPELT_SITE}${path}`, 'light');
      await expect(header(page).locator('h1')).toBeVisible();
      await expect(page.locator('.qm-page-meta')).toHaveCount(0);
      await expect(header(page).locator('time')).toHaveCount(0);
      await expect(header(page).locator('.qm-lede:last-child')).toHaveCount(1);
    }
    // A page's own date still shows, with no project date to compare.
    await open(page, `${MISSPELT_SITE}/review-round/`, 'light');
    await expect(header(page).locator('.qm-lede + .qm-page-meta:last-child')).toHaveText('Last updated 2026-10-06');
    expect(errors).toEqual([]);
  });

  test('a dated page with no lede shows "Last updated" straight under its title', async ({ page, request }) => {
    const errors = watchErrors(page);
    const json = await pageJson(request, MISSPELT_SITE, NO_LEDE.path);
    expect(json.frontmatter).not.toHaveProperty('subtitle');
    expect(json.frontmatter.date).toBe('2026-10-06');
    await open(page, `${MISSPELT_SITE}${NO_LEDE.path}`, 'light');
    await expect(header(page).locator('.qm-lede')).toHaveCount(0);
    const meta = header(page).locator('h1 + .qm-page-meta:last-child');
    await expect(meta).toHaveText('Last updated 2026-10-06');
    await expect(meta.locator('time')).toHaveAttribute('datetime', '2026-10-06');
    // The title's bottom margin spaces the line from it, and the header's
    // rule sits the header's padding below it.
    const gaps = await meta.evaluate((p) => {
      const h1 = p.previousElementSibling!;
      const head = p.parentElement!;
      const style = getComputedStyle(head);
      const line = p.getBoundingClientRect();
      return {
        above: line.top - h1.getBoundingClientRect().bottom,
        margin: parseFloat(getComputedStyle(h1).marginBottom),
        below: head.getBoundingClientRect().bottom - line.bottom,
        padding: parseFloat(style.paddingBottom) + parseFloat(style.borderBottomWidth),
      };
    });
    expect(gaps.margin).toBeGreaterThan(0);
    expect(gaps.above).toBeCloseTo(gaps.margin, 1);
    expect(gaps.below).toBeCloseTo(gaps.padding, 1);
    expect(errors).toEqual([]);
  });
});
