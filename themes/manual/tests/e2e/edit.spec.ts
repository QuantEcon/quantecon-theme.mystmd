import { test, expect, type Page } from '@playwright/test';
import { hydrated, watchErrors } from './hydrated';
import { BASE_PATH, BASE_SITE, EDITED, GITHUB, PAGES, SITE } from './sites';

/**
 * The page's "Edit this page" link (app/components/EditLink.tsx): a link to
 * the page's frontmatter `edit_url`, as mystmd gives it, and none without
 * one.
 *
 * The fixture (tests/fixture/myst.yml.in) names its repository as the
 * project's `github`, from which mystmd would give every page an edit URL,
 * and turns that off with `edit_url: null` under `project:`. One page,
 * review-round.md, sets its own `edit_url`. Each check runs under `myst
 * start` and in the static build for a base URL, whose link must not carry
 * the base.
 */

const SITES = [
  ['myst start', (path: string) => `${SITE}${path}`],
  ['static build under a base URL', (path: string) => `${BASE_SITE}${BASE_PATH}${path}`],
] as const;

type At = (path: string) => string;

/** The link's accessible name: its text, and that it opens a new tab. */
const NAME = 'Edit this page (opens in a new tab)';
const editLink = (page: Page) => page.getByRole('link', { name: /^Edit this page/ });

/** A page's file name in the fixture, from its path: `/` is `index`. */
const fileOf = (path: string) => (path === '/' ? 'index' : path.replace(/^\/|\/$/g, ''));

/** The page's data as the site serves it beside the page (`/review-round.json`), which the theme renders. */
async function pageData(page: Page, at: At, path: string) {
  const res = await page.request.get(at(`/${fileOf(path)}.json`));
  expect(res.ok(), `${path} data`).toBe(true);
  const data = (await res.json()) as { frontmatter: { edit_url?: string | null; source_url?: string | null } };
  return data.frontmatter;
}

for (const [name, at] of SITES) {
  test.describe(`the edit link (${name})`, () => {
    test("a page's edit_url is one link, as written, after the text", async ({ page }) => {
      const errors = watchErrors(page);
      await page.goto(at(EDITED.path));
      await hydrated(page);
      const link = editLink(page);
      await expect(link).toHaveCount(1);
      await expect(link).toBeVisible();
      await expect(link).toHaveAccessibleName(NAME);
      // The URL unchanged: no base URL, nothing added.
      await expect(link).toHaveAttribute('href', EDITED.url);
      expect((await pageData(page, at, EDITED.path)).edit_url).toBe(EDITED.url);
      // A link out of the site, as the rail's toc `url:` links are.
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noreferrer');
      await expect(link.locator('svg')).toBeVisible();
      // At the foot of the article, below its text and above the previous
      // and next links.
      await expect(page.locator('main article > footer').getByRole('link')).toHaveAttribute('href', EDITED.url);
      const box = (await link.boundingBox())!;
      const text = (await page.locator('main article .qm-doc-body').boundingBox())!;
      const pager = (await page.getByRole('navigation', { name: 'Previous and next pages' }).boundingBox())!;
      expect(box.y).toBeGreaterThan(text.y + text.height);
      expect(box.y + box.height).toBeLessThan(pager.y);
      expect(errors).toEqual([]);
    });

    test('`edit_url: null` under project: leaves every other page without one', async ({ page }) => {
      for (const path of PAGES) {
        await page.goto(at(path));
        await hydrated(page);
        const frontmatter = await pageData(page, at, path);
        if (path === EDITED.path) {
          // The page that sets its own still has its link.
          await expect(editLink(page)).toHaveAttribute('href', EDITED.url);
          continue;
        }
        // mystmd had what it makes an edit URL from, the project's `github`
        // and the page's file in git: it made the page's source URL from
        // them, and left `edit_url` null. A page's file is Markdown, or, for
        // the page of cell outputs, a notebook.
        const source = frontmatter.source_url ?? '';
        expect(
          source.startsWith(`${GITHUB}/blob/`) && ['.md', '.ipynb'].some((ext) => source.endsWith(`/${fileOf(path)}${ext}`)),
          `${path}: ${source}`,
        ).toBe(true);
        expect(frontmatter.edit_url, path).toBeNull();
        await expect(editLink(page), path).toHaveCount(0);
        await expect(page.locator('main article > footer'), path).toHaveCount(0);
      }
    });

    test('the link is in the page as served, without scripts', async ({ browser }) => {
      const ctx = await browser.newContext({ javaScriptEnabled: false });
      const page = await ctx.newPage();
      await page.goto(at(EDITED.path));
      await expect(editLink(page)).toHaveAttribute('href', EDITED.url);
      await expect(editLink(page)).toBeVisible();
      await page.goto(at('/vocabulary/'));
      await expect(page.locator('main h1')).toHaveText('Vocabulary');
      await expect(editLink(page)).toHaveCount(0);
      await ctx.close();
    });
  });
}

test('the edit link takes the focus ring from the keyboard', async ({ page }) => {
  await page.goto(EDITED.path);
  await hydrated(page);
  // Back from the first link after it, the previous page's.
  await page.getByRole('navigation', { name: 'Previous and next pages' }).getByRole('link').first().focus();
  await page.keyboard.press('Shift+Tab');
  const link = editLink(page);
  await expect(link).toBeFocused();
  await expect(link).toHaveCSS('outline-style', 'solid');
  await expect(link).toHaveCSS('outline-width', '2px');
  await expect(link).toHaveCSS('outline-color', 'rgb(0, 114, 188)');
});
