/**
 * The on-page outline's entries (app/outline.ts). Requires Node 22.18+ or
 * 23.6+ (type stripping).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bandMargin, outlineOf, showsOutline } from '../../app/outline.ts';

const text = (value) => ({ type: 'text', value });
const heading = (depth, id, ...children) => ({ type: 'heading', depth, identifier: id, children });

test('the level-2 headings, in order, with their ids and text', () => {
  const tree = {
    type: 'root',
    children: [
      { type: 'block', children: [heading(2, 'one', text('One'), { type: 'inlineCode', value: 'code' })] },
      { type: 'paragraph', children: [text('Body')] },
      { type: 'block', children: [heading(3, 'sub', text('Sub')), heading(2, 'two', text('Two '))] },
    ],
  };
  assert.deepEqual(outlineOf(tree), [
    { id: 'one', title: 'Onecode' },
    { id: 'two', title: 'Two' },
  ]);
});

test("a heading's html_id wins over its identifier", () => {
  const tree = { type: 'root', children: [{ ...heading(2, 'label', text('A')), html_id: 'a' }] };
  assert.deepEqual(outlineOf(tree), [{ id: 'a', title: 'A' }]);
});

test('no headings, no entries', () => {
  assert.deepEqual(outlineOf({ type: 'root', children: [] }), []);
  assert.deepEqual(outlineOf(undefined), []);
});

test('the outline is shown with two entries or more, not with one or none', () => {
  const entry = (id) => ({ id, title: id });
  assert.equal(showsOutline([]), false);
  assert.equal(showsOutline([entry('a')]), false);
  assert.equal(showsOutline([entry('a'), entry('b')]), true);
  assert.equal(showsOutline([entry('a'), entry('b'), entry('c')]), true);
});

test("the band runs from the header's foot to 40% down the window, in pixels", () => {
  assert.equal(bandMargin(900, 56), '-56px 0px -540px 0px');
  assert.equal(bandMargin(800, 56), '-56px 0px -480px 0px');
  // Rounded to whole pixels, and never a negative inset.
  assert.equal(bandMargin(333, 56), '-56px 0px -200px 0px');
  assert.equal(bandMargin(0, 56), '-56px 0px -0px 0px');
});
