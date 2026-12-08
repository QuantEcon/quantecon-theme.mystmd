/**
 * The manual's contents (app/nav.ts). Requires Node 22.18+ or 23.6+ (type
 * stripping).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildNav, locate } from '../../app/nav.ts';

// The fixture manual's manifest (tests/fixture/myst.yml.in), as mystmd 1.15
// writes it, trimmed to the fields the module reads.
const project = {
  title: 'QuantEcon Translation Manual',
  index: 'index',
  pages: [
    { level: 1, title: 'Start here' },
    { slug: 'how-it-works', title: 'How an edition is built', level: 2 },
    { level: 1, title: 'Getting started' },
    { slug: 'getting-started', title: 'Access and set-up', level: 2 },
    { level: 1, title: 'Reviewing a lecture' },
    { slug: 'review-round', title: 'How a review round works', level: 2 },
    { slug: 'reviewing-on-github', title: 'Reviewing on GitHub', level: 2 },
    { level: 1, title: 'Reference' },
    { slug: 'vocabulary', title: 'Vocabulary', level: 2 },
    { slug: 'changes', title: "What's changed", level: 2 },
    { level: 1, title: 'Elements' },
    { slug: 'callouts', title: 'Callouts', level: 2 },
    { slug: 'steps', title: 'Step lists', level: 2 },
    { slug: 'reference', title: 'Reference blocks', level: 2 },
    { slug: 'diagrams', title: 'Diagrams', level: 2 },
  ],
};

test('the index leads, without a group title; each toc group follows with its pages', () => {
  const nav = buildNav(project, 'Welcome');
  assert.deepEqual(
    nav.groups.map((g) => [g.title, g.pages.map((p) => p.title)]),
    [
      [undefined, ['Welcome']],
      ['Start here', ['How an edition is built']],
      ['Getting started', ['Access and set-up']],
      ['Reviewing a lecture', ['How a review round works', 'Reviewing on GitHub']],
      ['Reference', ['Vocabulary', "What's changed"]],
      ['Elements', ['Callouts', 'Step lists', 'Reference blocks', 'Diagrams']],
    ],
  );
});

test('every page in reading order, with its path and its group', () => {
  const { order } = buildNav(project, 'Welcome');
  assert.deepEqual(
    order.map((p) => [p.slug, p.path, p.group]),
    [
      ['index', '/', undefined],
      ['how-it-works', '/how-it-works', 'Start here'],
      ['getting-started', '/getting-started', 'Getting started'],
      ['review-round', '/review-round', 'Reviewing a lecture'],
      ['reviewing-on-github', '/reviewing-on-github', 'Reviewing a lecture'],
      ['vocabulary', '/vocabulary', 'Reference'],
      ['changes', '/changes', 'Reference'],
      ['callouts', '/callouts', 'Elements'],
      ['steps', '/steps', 'Elements'],
      ['reference', '/reference', 'Elements'],
      ['diagrams', '/diagrams', 'Elements'],
    ],
  );
});

test('a page is named by its short title when it has one', () => {
  const nav = buildNav({ index: 'index', pages: [{ slug: 'a', title: 'A long title', short_title: 'A' }] });
  assert.equal(nav.order[1].title, 'A');
});

test("without the index page's name, the index takes the project's title", () => {
  assert.equal(buildNav(project).order[0].title, 'QuantEcon Translation Manual');
});

test("nested slugs take myst's URL paths", () => {
  const nav = buildNav({ index: 'index', pages: [{ slug: 'languages.index' }, { slug: 'languages.ja' }] });
  assert.deepEqual(
    nav.order.map((p) => p.path),
    ['/', '/languages', '/languages/ja'],
  );
});

test('pages before the first group title stay with the index; empty groups are dropped', () => {
  const nav = buildNav({
    index: 'index',
    pages: [{ slug: 'intro', title: 'Intro' }, { title: 'Empty' }, { title: 'Part' }, { slug: 'b', title: 'B' }],
  });
  assert.deepEqual(
    nav.groups.map((g) => [g.title, g.pages.map((p) => p.slug)]),
    [
      [undefined, ['index', 'intro']],
      ['Part', ['b']],
    ],
  );
});

test('locate: a page and its neighbours; the first and last have one', () => {
  const nav = buildNav(project, 'Welcome');
  const first = locate(nav, 'index');
  assert.equal(first.prev, undefined);
  assert.equal(first.next?.slug, 'how-it-works');
  const middle = locate(nav, 'getting-started');
  assert.deepEqual([middle.prev?.slug, middle.page?.slug, middle.next?.slug], ['how-it-works', 'getting-started', 'review-round']);
  const last = locate(nav, 'diagrams');
  assert.equal(last.prev?.slug, 'reference');
  assert.equal(last.next, undefined);
  assert.deepEqual(locate(nav, 'not-a-page'), {});
  assert.deepEqual(locate(nav, undefined), {});
});

test('an empty project has no contents', () => {
  assert.deepEqual(buildNav(undefined), { groups: [], order: [] });
});
