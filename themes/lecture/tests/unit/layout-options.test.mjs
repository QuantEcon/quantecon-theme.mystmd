/**
 * Unit tests for app/layoutOptions.ts: how a page's `site:` frontmatter block
 * and the site-wide `site.options` combine into the `hide_toc` and
 * `hide_search` a page renders with. The rows are the PR's table, plus the
 * not-found page, which has no page block. The site level has no fixture
 * server of its own, so this is its committed test; the page level is also
 * covered end to end by the "Layout options" block in tests/visual/theme.spec.ts.
 *
 * Run with: npm run test:unit
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { layoutOptions } from '../../app/layoutOptions.ts';

const both = { hide_toc: true, hide_search: true };

test('the site turns both on: every page hides both', () => {
  assert.deepEqual(layoutOptions(both, {}), both);
  assert.deepEqual(layoutOptions(both, undefined), both);
});

test('a page turns one off over the site', () => {
  assert.deepEqual(layoutOptions(both, { hide_toc: false }), {
    hide_toc: false,
    hide_search: true,
  });
});

test('a page turns one on over the site', () => {
  assert.deepEqual(layoutOptions({ hide_toc: false, hide_search: false }, { hide_search: true }), {
    hide_toc: false,
    hide_search: true,
  });
});

test('neither sets them: nothing is hidden', () => {
  const none = layoutOptions({}, {});
  assert.ok(!none.hide_toc && !none.hide_search);
  const missing = layoutOptions(undefined, undefined);
  assert.ok(!missing.hide_toc && !missing.hide_search);
});

test('a page that sets only one leaves the other to the site', () => {
  assert.deepEqual(layoutOptions({ hide_search: true }, { hide_toc: true }), both);
  assert.deepEqual(layoutOptions({ hide_toc: true }, { hide_search: false }), {
    hide_toc: true,
    hide_search: false,
  });
});

test('the not-found page, with no page block, gets the site-wide values', () => {
  assert.deepEqual(layoutOptions(both), both);
  assert.deepEqual(layoutOptions({ hide_toc: true }), { hide_toc: true, hide_search: undefined });
});

test('other site and page options do not leak through', () => {
  assert.deepEqual(
    Object.keys(layoutOptions({ ...both, twitter: 'quantecon' }, { translators: '' })).sort(),
    ['hide_search', 'hide_toc'],
  );
});
