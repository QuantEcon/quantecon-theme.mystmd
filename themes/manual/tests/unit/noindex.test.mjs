/**
 * The `noindex` option's matcher (app/noindex.ts). Requires Node 22.18+ or
 * 23.6+ (type stripping).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NOINDEX_META, noindexMatcher } from '../../app/noindex.ts';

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
    expectMatches(['/manual/drafts/'], base, ['/drafts/', '/drafts/x/', '/manual/drafts/x/'], ['/', '/x/', '/manual/x/']);
  }
  // A base of more than one segment.
  expectMatches(['/a/b/drafts'], '/a/b', ['/drafts/', '/a/b/drafts/x/'], ['/a/drafts/', '/b/drafts/']);
});

test('the base URL is removed from the front of a path', () => {
  expectMatches(['drafts/'], '/manual', ['/manual/drafts/', '/manual/drafts/x/', '/drafts/'], ['/manual/', '/manual/x/']);
});

test('a base URL that does not lead a path or prefix leaves it as it is', () => {
  expectMatches(['/manuals/drafts/'], '/manual', ['/manuals/drafts/'], ['/drafts/']);
  expectMatches(['drafts/'], '/manual', ['/drafts/'], ['/manuals/drafts/', '/other/drafts/']);
});

test('a path or prefix that is just the base URL keeps it', () => {
  // The router hands over paths below the base, so `/manual/` is the site's
  // own `manual/` folder: an exact match is not the site root.
  expectMatches(['/manual/'], '/manual', ['/manual/', '/manual/manual/'], ['/', '/drafts/']);
  expectMatches(['/'], '/manual', ['/manual'], []);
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
