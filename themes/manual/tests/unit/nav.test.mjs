/**
 * The manual's contents (app/nav.ts). Requires Node 22.18+ or 23.6+ (type
 * stripping).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildNav, groupOf, isLink, locate, openGroups } from '../../app/nav.ts';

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
    nav.groups.map((g) => [g.title, g.items.map((p) => p.title)]),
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
    pages: [
      { slug: 'intro', title: 'Intro', level: 1 },
      { title: 'Empty', level: 1 },
      { title: 'Part', level: 1 },
      { slug: 'b', title: 'B', level: 2 },
    ],
  });
  assert.deepEqual(
    nav.groups.map((g) => [g.title, g.items.map((p) => p.slug)]),
    [
      [undefined, ['index', 'intro']],
      ['Part', ['b']],
    ],
  );
});

// The manifest mystmd 1.15 writes for this toc, trimmed to the fields the
// module reads:
//
//   - file: index.md
//   - title: Guides
//     children:
//       - file: a.md
//       - title: Sub
//         children:
//           - file: s1.md
//       - file: a2.md
//   - file: glossary.md
//   - title: Style guide
//     url: https://example.com/style
//   - title: Links
//     children:
//       - file: b.md
//       - title: External in group
//         url: https://example.org/x
//         open_in_same_tab: true
//   - file: c.md
//     children:
//       - file: c1.md
//   - url: https://example.net/bare
const shapes = {
  index: 'index',
  pages: [
    { level: 1, title: 'Guides' },
    { slug: 'a', title: 'Page a', level: 2 },
    { level: 2, title: 'Sub' },
    { slug: 's1', title: 'Page s1', level: 3 },
    { slug: 'a2', title: 'Page a2', level: 2 },
    { slug: 'glossary', title: 'Page glossary', level: 1 },
    { title: 'Style guide', url: 'https://example.com/style', level: 1 },
    { level: 1, title: 'Links' },
    { slug: 'b', title: 'Page b', level: 2 },
    { title: 'External in group', url: 'https://example.org/x', open_in_same_tab: true, level: 2 },
    { slug: 'c', title: 'Page c', level: 1 },
    { slug: 'c1', title: 'Page c1', level: 2 },
    { title: 'https://example.net/bare', url: 'https://example.net/bare', level: 1 },
  ],
};

test("an entry at or above a title's level leaves its group; what follows is untitled up to the next title", () => {
  const nav = buildNav(shapes, 'Home');
  assert.deepEqual(
    nav.groups.map((g) => [g.title, g.items.map((item) => item.slug ?? item.url)]),
    [
      [undefined, ['index']],
      ['Guides', ['a']],
      ['Sub', ['s1']],
      // Back under Guides, after the nested title.
      [undefined, ['a2']],
      // Back at the top level, under no title.
      [undefined, ['glossary', 'https://example.com/style']],
      ['Links', ['b', 'https://example.org/x']],
      [undefined, ['c', 'c1', 'https://example.net/bare']],
    ],
  );
});

test("a page's group is the innermost title it is under", () => {
  const { order } = buildNav(shapes, 'Home');
  assert.deepEqual(
    order.map((p) => [p.slug, p.group]),
    [
      ['index', undefined],
      ['a', 'Guides'],
      ['s1', 'Sub'],
      ['a2', 'Guides'],
      ['glossary', undefined],
      ['b', 'Links'],
      ['c', undefined],
      ['c1', undefined],
    ],
  );
});

test('a toc url is a link where it stands, named by its title; the reading order skips it', () => {
  const nav = buildNav(shapes, 'Home');
  const links = nav.groups.flatMap((g) => g.items.filter(isLink));
  assert.deepEqual(links, [
    { url: 'https://example.com/style', title: 'Style guide' },
    { url: 'https://example.org/x', title: 'External in group', sameTab: true },
    { url: 'https://example.net/bare', title: 'https://example.net/bare' },
  ]);
  assert.ok(nav.order.every((p) => !isLink(p) && p.path));
  // The page before a link and the page after it are neighbours.
  assert.equal(locate(nav, 'b').next?.slug, 'c');
});

test('a group with only a link is kept', () => {
  const nav = buildNav({
    index: 'index',
    title: 'Manual',
    pages: [
      { level: 1, title: 'Elsewhere' },
      { title: 'Style guide', url: 'https://example.com/style', level: 2 },
    ],
  });
  assert.deepEqual(
    nav.groups.map((g) => [g.title, g.items.map((item) => item.title)]),
    [
      [undefined, ['Manual']],
      ['Elsewhere', ['Style guide']],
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

// openGroups: which groups start open (the `contents_open` site option).
const titled = (nav, flags) => nav.groups.map((g, i) => [g.title, flags[i]]);

test('without the contents_open option, every group is open', () => {
  const nav = buildNav(project, 'Welcome');
  for (const option of [undefined, null, [], [''], ['  '], [3, null], {}]) {
    assert.ok(
      openGroups(nav, 'vocabulary', option).every(Boolean),
      `every group is open with ${JSON.stringify(option)}`,
    );
  }
});

test('with contents_open, only the listed groups, the current page\'s and the untitled one are open', () => {
  const nav = buildNav(project, 'Welcome');
  assert.deepEqual(titled(nav, openGroups(nav, 'index', ['Start here'])), [
    [undefined, true],
    ['Start here', true],
    ['Getting started', false],
    ['Reviewing a lecture', false],
    ['Reference', false],
    ['Elements', false],
  ]);
  // The current page's group opens though it is not listed.
  assert.deepEqual(titled(nav, openGroups(nav, 'steps', ['Start here'])), [
    [undefined, true],
    ['Start here', true],
    ['Getting started', false],
    ['Reviewing a lecture', false],
    ['Reference', false],
    ['Elements', true],
  ]);
});

test('contents_open matches titles after trimming and ignoring case, and takes a bare string', () => {
  const nav = buildNav(project, 'Welcome');
  const open = (option) =>
    nav.groups.filter((g, i) => g.title && openGroups(nav, undefined, option)[i]).map((g) => g.title);
  assert.deepEqual(open(['  reviewing A LECTURE ', 'reference']), ['Reviewing a lecture', 'Reference']);
  assert.deepEqual(open('Elements'), ['Elements']);
  // A title that names no group leaves the titled groups closed, without error.
  assert.deepEqual(open(['No such group']), []);
  // A title must match whole: "Reference" is not "Reference blocks", nor the reverse.
  assert.deepEqual(open(['Ref']), []);
});

test('groupOf finds the group holding a page, by its slug', () => {
  const nav = buildNav(project, 'Welcome');
  const titleOf = (slug) => nav.groups[groupOf(nav, slug)]?.title;
  // The index leads, in the group without a title.
  assert.equal(groupOf(nav, 'index'), 0);
  assert.equal(titleOf('how-it-works'), 'Start here');
  assert.equal(titleOf('reviewing-on-github'), 'Reviewing a lecture');
  assert.equal(titleOf('diagrams'), 'Elements');
  // No page, or none with that slug: no group.
  assert.equal(groupOf(nav, undefined), -1);
  assert.equal(groupOf(nav, 'no-such-page'), -1);
  // A slug is matched whole: "review" is no page's slug.
  assert.equal(groupOf(nav, 'review'), -1);
});

test('a group of only toc url entries holds no page, and is open only if listed', () => {
  const nav = buildNav(
    {
      index: 'index',
      pages: [
        { level: 1, title: 'Out' },
        { url: 'https://example.org/', title: 'Example', level: 2 },
        { level: 1, title: 'In' },
        { slug: 'page', title: 'Page', level: 2 },
      ],
    },
    'Home',
  );
  assert.equal(groupOf(nav, 'page'), 2);
  assert.deepEqual(titled(nav, openGroups(nav, 'page', ['nothing'])), [
    [undefined, true],
    ['Out', false],
    ['In', true],
  ]);
  assert.deepEqual(titled(nav, openGroups(nav, 'page', ['out'])), [
    [undefined, true],
    ['Out', true],
    ['In', true],
  ]);
});
