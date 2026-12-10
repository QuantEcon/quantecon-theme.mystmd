/**
 * The `noindex` option's matcher (app/noindex.ts). Requires Node 22.18+ or
 * 23.6+ (type stripping).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NOINDEX_META, noindexCoversSite, noindexMatcher } from '../../app/noindex.ts';

/** Assert which of `paths` the option's prefixes match, and that the rest are not matched. */
function expectMatches(option, baseurl, matched, unmatched) {
  const listed = noindexMatcher(option, baseurl);
  for (const path of matched) assert.equal(listed(path), true, `${JSON.stringify(option)} should match ${path}`);
  for (const path of unmatched) assert.equal(listed(path), false, `${JSON.stringify(option)} should not match ${path}`);
}

test('the robots tag', () => {
  assert.deepEqual(NOINDEX_META, { name: 'robots', content: 'noindex' });
});

test('a prefix matches the page at it and every page below it', () => {
  expectMatches(
    ['/drafts/'],
    undefined,
    ['/drafts/', '/drafts', 'drafts', '/drafts/intro/', '/drafts/intro', '/drafts/a/b/c/'],
    ['/', '', '/intro/', '/guides/drafts/'],
  );
});

test('a prefix matches whole path segments only', () => {
  expectMatches(
    ['/drafts'],
    undefined,
    ['/drafts/', '/drafts/x/'],
    ['/drafts-old/', '/drafts-old/x/', '/draft/', '/draftsx', '/my-drafts/'],
  );
  // A prefix of two segments needs both.
  expectMatches(['guides/new'], undefined, ['/guides/new/', '/guides/new/x/'], ['/guides/', '/guides/newer/', '/new/']);
});

test('leading and trailing slashes count for nothing, on either side', () => {
  for (const prefix of ['drafts', '/drafts', 'drafts/', '/drafts/', '//drafts//', '  /drafts/  ']) {
    expectMatches([prefix], undefined, ['drafts', '/drafts', 'drafts/', '/drafts/', '/drafts/x', 'drafts/x/'], ['/x/']);
  }
});

test('matching is case-sensitive, as URL paths are', () => {
  expectMatches(['Drafts/'], undefined, ['/Drafts/'], ['/drafts/']);
});

test('several prefixes: a page under any one of them', () => {
  expectMatches(
    ['drafts/', '/guides/new', 'vocabulary'],
    undefined,
    ['/drafts/', '/drafts/x/', '/guides/new/', '/guides/new/y/', '/vocabulary/'],
    ['/', '/guides/', '/guides/old/', '/vocabulary-old/', '/review-round/'],
  );
});

test('a single string is one prefix', () => {
  expectMatches('drafts/', undefined, ['/drafts/', '/drafts/x/'], ['/', '/x/']);
});

test('an empty value, or none, matches nothing', () => {
  const paths = ['/', '', '/drafts/', '/a/b/'];
  for (const option of [undefined, null, [], '', '   ', [''], ['  '], [null, 3, {}, []], {}, 7, true]) {
    expectMatches(option, undefined, [], paths);
    expectMatches(option, '/manual', [], paths);
  }
});

test('blank items and items that are not strings are skipped; the rest still count', () => {
  expectMatches(['', 3, null, 'drafts/', '  '], undefined, ['/drafts/x/'], ['/', '/x/']);
});

test('`/` matches every page, the index included', () => {
  for (const prefix of ['/', '//', ' / ']) {
    expectMatches([prefix], undefined, ['/', '', '/drafts/', '/a/b/c/'], []);
    expectMatches([prefix], '/manual', ['/', '/manual/', '/manual/drafts/', '/x/'], []);
  }
});

test('the base URL is removed from the front of a prefix', () => {
  // Written as the address bar shows it, under the site's base URL.
  for (const base of ['/manual', '/manual/', 'manual', ' /manual ']) {
    expectMatches(['/manual/drafts/'], base, ['/drafts/', '/drafts/x/'], ['/', '/x/', '/manual/x/', '/manual/drafts/']);
  }
  // A base of more than one segment.
  expectMatches(['/a/b/drafts'], '/a/b', ['/drafts/', '/drafts/x/'], ['/a/drafts/', '/b/drafts/', '/a/b/drafts/x/']);
});

test('a page path is matched as it is: it is below the base URL already', () => {
  // The router's pathname and sitemap.xml's paths do not carry the base, so
  // a path that starts with it is in the site's folder of that name.
  expectMatches(['drafts/'], '/manual', ['/drafts/', '/drafts/x/'], ['/manual/drafts/', '/manual/drafts/x/', '/manual/', '/manual/x/']);
});

test('a base URL that does not lead a prefix leaves it as it is', () => {
  expectMatches(['/manuals/drafts/'], '/manual', ['/manuals/drafts/'], ['/drafts/']);
  expectMatches(['drafts/'], '/manual', ['/drafts/'], ['/manuals/drafts/', '/other/drafts/']);
});

test("a prefix that is just the base URL names the site's own folder of that name", () => {
  // Not the site root, which is `/`: an exact match keeps the base.
  expectMatches(['/manual/'], '/manual', ['/manual/', '/manual/x/', '/manual/manual/'], ['/', '', '/drafts/', '/x/']);
  expectMatches(['/'], '/manual', ['/', '/manual', '/x/'], []);
});

test('a first folder named as the base URL is a folder like any other', () => {
  // The site's `manual/` folder, under the base URL `/manual`: its index
  // page and a page below it, listed by naming the folder ...
  for (const prefix of ['/manual/', 'manual', '/manual']) {
    expectMatches([prefix], '/manual', ['/manual/', '/manual', '/manual/x/', '/manual/x/y'], ['/', '/x/']);
  }
  // ... or one page below it, written as the address bar shows it.
  expectMatches(['/manual/manual/x/'], '/manual', ['/manual/x/', '/manual/x/y/'], ['/manual/', '/x/']);
  // A prefix below the base does not reach into that folder.
  expectMatches(['drafts/'], '/manual', ['/drafts/'], ['/manual/drafts/', '/manual/drafts/intro/']);
});

test('no base URL, or an empty one, removes nothing', () => {
  for (const base of [undefined, '', '/', '  ']) {
    expectMatches(['/manual/drafts/'], base, ['/manual/drafts/'], ['/drafts/']);
  }
});

test('the paths getSiteSlugs gives the sitemap: the index is the empty string', () => {
  const listed = noindexMatcher(['elements/', '/vocabulary', '/review'], undefined);
  const slugs = ['', '/how-it-works', '/review-round', '/vocabulary', '/elements/callouts', '/elements/steps'];
  assert.deepEqual(
    slugs.filter((path) => !listed(path)),
    ['', '/how-it-works', '/review-round'],
  );
});

test('the whole site: a list with `/` in it, however it is written', () => {
  for (const option of [['/'], '/', ['//'], [' / '], ['drafts/', '/'], ['', '/', 3]]) {
    for (const base of [undefined, '', '/manual', '/a/b']) {
      assert.equal(noindexCoversSite(option, base), true, `${JSON.stringify(option)} under ${base}`);
    }
  }
});

test('not the whole site: no option, or prefixes that cover some pages only', () => {
  for (const option of [undefined, null, [], '', [''], ['  '], [null, 3], ['elements/'], ['elements/', '/vocabulary'], 'drafts']) {
    for (const base of [undefined, '/manual']) {
      assert.equal(noindexCoversSite(option, base), false, `${JSON.stringify(option)} under ${base}`);
    }
  }
  // A prefix that is just the base URL names the site's `manual/` folder.
  assert.equal(noindexCoversSite(['/manual/'], '/manual'), false);
  assert.equal(noindexCoversSite(['/manual'], '/manual/'), false);
});

test('the whole site exactly when the matcher matches every page', () => {
  const pages = ['/', '', '/manual/', '/manual/x/', '/drafts/', '/elements/callouts/', '/a/b/c/'];
  const options = [['/'], ['elements/'], ['/manual/'], ['/manual/drafts/'], ['drafts/', '/'], [], ['manual', 'drafts', 'elements', 'a']];
  for (const option of options) {
    for (const base of [undefined, '/manual']) {
      const listed = noindexMatcher(option, base);
      assert.equal(
        noindexCoversSite(option, base),
        pages.every((path) => listed(path)),
        `${JSON.stringify(option)} under ${base}`,
      );
    }
  }
});
