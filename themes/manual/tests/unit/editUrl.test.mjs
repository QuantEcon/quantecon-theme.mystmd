/** The page's edit URL (app/editUrl.ts). Requires Node 22.18+ or 23.6+ (type stripping). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { editUrlOf } from '../../app/editUrl.ts';

const EDIT = 'https://github.com/example/manual/edit/main/getting-started.md';

test('the frontmatter edit_url, unchanged', () => {
  assert.equal(editUrlOf({ edit_url: EDIT }), EDIT);
  assert.equal(editUrlOf({ edit_url: ` ${EDIT}` }), ` ${EDIT}`);
});

test('none when edit_url is null, as `edit_url: null` sets it', () => {
  assert.equal(editUrlOf({ edit_url: null }), undefined);
});

test('none when the page has no edit_url, or no frontmatter', () => {
  assert.equal(editUrlOf({}), undefined);
  assert.equal(editUrlOf({ github: 'https://github.com/example/manual' }), undefined);
  assert.equal(editUrlOf(undefined), undefined);
  assert.equal(editUrlOf(null), undefined);
});

test('none when edit_url is empty or not a string', () => {
  assert.equal(editUrlOf({ edit_url: '' }), undefined);
  assert.equal(editUrlOf({ edit_url: '  ' }), undefined);
  assert.equal(editUrlOf({ edit_url: false }), undefined);
  assert.equal(editUrlOf({ edit_url: { url: EDIT } }), undefined);
});
