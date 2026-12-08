/**
 * The on-page outline's entries (app/outline.ts). Requires Node 22.18+ or
 * 23.6+ (type stripping).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MIN_OUTLINE_ENTRIES, outlineOf } from '../../app/outline.ts';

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

test('no headings, no entries; the outline needs two', () => {
  assert.deepEqual(outlineOf({ type: 'root', children: [] }), []);
  assert.deepEqual(outlineOf(undefined), []);
  assert.equal(MIN_OUTLINE_ENTRIES, 2);
});
