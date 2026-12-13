/**
 * The page bar's words and when it shows (app/pageBar.ts). Requires Node
 * 22.18+ or 23.6+ (type stripping).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildNav, locate } from '../../app/nav.ts';
import { pageBarOf, titleGone, titleMargin } from '../../app/pageBar.ts';

test('a page in a group: the group, then the title, as the page header has them', () => {
  assert.deepEqual(pageBarOf({ title: 'How a review round works', group: 'Reviewing a lecture' }), {
    group: 'Reviewing a lecture',
    title: 'How a review round works',
  });
});

test('a page in no group: the title alone', () => {
  assert.deepEqual(pageBarOf({ title: "What's changed" }), { title: "What's changed" });
  assert.deepEqual(pageBarOf({ title: "What's changed", group: '  ' }), { title: "What's changed" });
});

test("from the contents: a page's toc group, and none for a page listed after the index outside every group", () => {
  // The fixture's toc as the misspelt test site serves it (tests/serve.sh,
  // UNGROUPED): changes.md moved from its group to follow the index page.
  const project = {
    index: 'index',
    pages: [
      { slug: 'changes', title: "What's changed", level: 1 },
      { level: 1, title: 'Reviewing a lecture' },
      { slug: 'review-round', title: 'How a review round works', level: 2 },
    ],
  };
  const nav = buildNav(project, 'Welcome');
  const bar = (slug, title) => pageBarOf({ title, group: locate(nav, slug).page?.group, home: slug === project.index });
  assert.deepEqual(bar('review-round', 'How a review round works'), {
    group: 'Reviewing a lecture',
    title: 'How a review round works',
  });
  assert.deepEqual(bar('changes', "What's changed"), { title: "What's changed" });
  assert.equal(bar('index', 'Translating QuantEcon lectures'), undefined);
});

test('the words are trimmed', () => {
  assert.deepEqual(pageBarOf({ title: ' Math ', group: ' Style Guide ' }), { group: 'Style Guide', title: 'Math' });
});

test('the home page has no bar, whatever its title', () => {
  assert.equal(pageBarOf({ title: 'QuantEcon Operations Manual', home: true }), undefined);
  assert.equal(pageBarOf({ title: 'Translating QuantEcon lectures', group: 'Start here', home: true }), undefined);
});

test('a page with no title has no bar', () => {
  assert.equal(pageBarOf({}), undefined);
  assert.equal(pageBarOf({ title: '', group: 'Reference' }), undefined);
  assert.equal(pageBarOf({ title: '   ' }), undefined);
});

test('the title is watched in the window less the header, in pixels', () => {
  assert.equal(titleMargin(56), '-56px 0px 0px 0px');
});

/** An observer entry for a title whose box ends at `bottom`, under a header whose foot is at `top`. */
const entry = (isIntersecting, bottom, top = 56) => ({
  isIntersecting,
  boundingClientRect: { bottom },
  rootBounds: top === null ? null : { top },
});

test('the bar shows once the title has gone up under the header', () => {
  assert.equal(titleGone(entry(false, 40), 56), true);
  assert.equal(titleGone(entry(false, 56), 56), true);
  assert.equal(titleGone(entry(false, -400), 56), true);
});

test('the bar is hidden while any of the title is in view below the header', () => {
  assert.equal(titleGone(entry(true, 57), 56), false);
  assert.equal(titleGone(entry(true, 400), 56), false);
});

test('the bar is hidden while the title is below the foot of the window', () => {
  assert.equal(titleGone(entry(false, 1200), 56), false);
});

test("without the root's bounds, the header's foot is the header's height from the top", () => {
  assert.equal(titleGone(entry(false, 50, null), 56), true);
  assert.equal(titleGone(entry(false, 900, null), 56), false);
});
