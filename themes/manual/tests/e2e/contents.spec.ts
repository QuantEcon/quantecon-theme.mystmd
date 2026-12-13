import { test, expect, type Page } from '@playwright/test';
import { hydrated, watchErrors } from './hydrated';
import { CONTENTS, CONTENTS_SITE, SITE } from './sites';

/**
 * The contents rail's groups (app/components/ContentsRail.tsx): each titled
 * toc group opens and closes from its title row. CONTENTS_SITE sets
 * `contents_open` to two groups (CONTENTS_OPEN), so only they, and the
 * current page's group, start open; SITE sets none, so every group does. A
 * reader's choices are kept in the tab's session storage, for each site.
 * Both sites run under `myst start`, so the router moves the reader between
 * pages: the rail stays mounted between two pages of the page route, and is
 * mounted anew between the index page's route and that one.
 */

const rail = (page: Page) => page.getByRole('navigation', { name: 'Manual contents', includeHidden: true });
/** A group's title row, by the group's title as the toc writes it. */
const summary = (page: Page, group: string) => rail(page).locator('summary', { hasText: group });
/** The pager's link to the next page. */
const next = (page: Page) =>
  page.getByRole('navigation', { name: 'Previous and next pages' }).getByRole('link', { name: /^Next/ });
/** A group's list of entries, named by its title. */
const list = (page: Page, group: string) =>
  rail(page).getByRole('list', { name: group, exact: true, includeHidden: true });

const TITLED = CONTENTS.filter((g) => g.group).map((g) => ({ group: g.group!, count: g.pages.length }));

async function open(page: Page, path: string) {
  await page.goto(`${CONTENTS_SITE}${path}`);
  await hydrated(page);
}

/** Checks which groups are open: an open group lists its entries; a closed one shows only its count. */
async function expectOpen(page: Page, openGroups: string[]) {
  for (const { group, count } of TITLED) {
    const row = summary(page, group);
    await expect(row.locator('.qm-nav-section__title')).toHaveText(group);
    if (openGroups.includes(group)) {
      await expect(list(page, group), `${group} is open`).toBeVisible();
      await expect(row.locator('.qm-nav-group__count')).toBeHidden();
    } else {
      await expect(list(page, group), `${group} is closed`).toBeHidden();
      await expect(row.locator('.qm-nav-group__count')).toHaveText(String(count));
    }
  }
}

test('without contents_open, every group starts open', async ({ page }) => {
  await page.goto(`${SITE}/`);
  await hydrated(page);
  await expectOpen(
    page,
    TITLED.map((g) => g.group),
  );
});

test('with contents_open, only the listed groups start open, matched ignoring case', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '/');
  await expectOpen(page, ['Start here', 'Reference']);
  // A closed group's row ends with its count and a chevron, which turns
  // down when the group opens.
  const row = summary(page, 'Elements');
  await expect(row.locator('.qm-nav-group__chevron')).toBeVisible();
  await expect(row.locator('.qm-nav-group__chevron')).toHaveCSS('transform', 'none');
  await expect(summary(page, 'Reference').locator('.qm-nav-group__chevron')).not.toHaveCSS('transform', 'none');
  expect(errors).toEqual([]);
});

test("the current page's group is open, though it is not listed", async ({ page }) => {
  await open(page, '/callouts/');
  await expectOpen(page, ['Start here', 'Reference', 'Elements']);
  await expect(rail(page).locator('[aria-current="page"]')).toHaveText('Callouts');
});

test("clicking a group's title row opens and closes it", async ({ page }) => {
  await open(page, '/');
  await summary(page, 'Getting started').click();
  await expect(list(page, 'Getting started')).toBeVisible();
  await expect(list(page, 'Getting started').getByRole('link')).toHaveText(['Access and set-up']);
  await summary(page, 'Start here').click();
  await expect(list(page, 'Start here')).toBeHidden();
  // From the keyboard too: the row takes focus and Enter toggles it.
  await summary(page, 'Elements').focus();
  await page.keyboard.press('Enter');
  await expect(list(page, 'Elements')).toBeVisible();
});

test("the reader's choices hold as they move between pages", async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '/how-it-works/');
  await summary(page, 'Getting started').click();
  await summary(page, 'Reference').click();
  await expectOpen(page, ['Start here', 'Getting started']);

  // To a page in a closed group: it opens, and the reader's choices hold.
  await list(page, 'Getting started').getByRole('link', { name: 'Access and set-up' }).click();
  await expect(page).toHaveURL(/\/getting-started\/?$/);
  await hydrated(page);
  await summary(page, 'Elements').click();
  await list(page, 'Elements').getByRole('link', { name: 'Cards', exact: true }).click();
  await expect(page).toHaveURL(/\/cards\/?$/);
  await hydrated(page);
  await expectOpen(page, ['Start here', 'Getting started', 'Elements']);

  // To the index, which has a route of its own.
  await rail(page).getByRole('link', { name: 'Welcome', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`^${CONTENTS_SITE}/?$`));
  await hydrated(page);
  await expectOpen(page, ['Start here', 'Getting started', 'Elements']);

  // They are kept for the tab, so a reload keeps them too.
  await page.reload();
  await hydrated(page);
  await expectOpen(page, ['Start here', 'Getting started', 'Elements']);
  expect(errors).toEqual([]);
});

test("moving on within a group the reader closed opens it again", async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '/callouts/');
  await summary(page, 'Elements').click();
  await expect(list(page, 'Elements')).toBeHidden();
  // The router moves the reader within the page route: the same rail, now
  // at a page of the closed group.
  await next(page).click();
  await expect(page).toHaveURL(/\/steps\/?$/);
  await expect(list(page, 'Elements')).toBeVisible();
  await expect(rail(page).locator('[aria-current="page"]')).toHaveText('Step lists');
  expect(errors).toEqual([]);
});

test('from the index, the pager leads into groups that open', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '/');
  // The reader closes Start here, which the site opens, and the index's next
  // page is in. A new rail, for the page route, opens it as the current
  // page's group.
  await summary(page, 'Start here').click();
  await expect(list(page, 'Start here')).toBeHidden();
  await next(page).click();
  await expect(page).toHaveURL(/\/how-it-works\/?$/);
  await expect(list(page, 'Start here')).toBeVisible();
  // On, within the page route, into Getting started, which the site does
  // not list; Start here stays open.
  await next(page).click();
  await expect(page).toHaveURL(/\/getting-started\/?$/);
  await expectOpen(page, ['Start here', 'Getting started', 'Reference']);
  expect(errors).toEqual([]);
});

test('without scripts, the groups start as the server renders them and still open and close', async ({
  browser,
}) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto(`${CONTENTS_SITE}/steps/`);
  await expectOpen(page, ['Start here', 'Reference', 'Elements']);
  await summary(page, 'Reviewing a lecture').click();
  await expect(list(page, 'Reviewing a lecture')).toBeVisible();
  await summary(page, 'Elements').click();
  await expect(list(page, 'Elements')).toBeHidden();
  await ctx.close();
});
