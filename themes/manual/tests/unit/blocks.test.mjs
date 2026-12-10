/**
 * What the list and table renderers read from mdast (app/blocks.ts).
 * Requires Node 22.18+ or 23.6+ (type stripping).
 *
 * The nodes are as mystmd 1.15 writes them: an ordered list carries `start`
 * (1 for a list written from `1.`); each list item's text is in paragraphs;
 * a table's rows are `tableRow` nodes whose header cells have `header: true`.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listStart, opensWithStrong, tableSections } from '../../app/blocks.ts';

const text = (value) => ({ type: 'text', value });
const strong = (value) => ({ type: 'strong', children: [text(value)] });
const para = (...children) => ({ type: 'paragraph', children });
const item = (...children) => ({ type: 'listItem', spread: true, children });
const cell = (value, header) => ({ type: 'tableCell', ...(header ? { header: true } : {}), children: [text(value)] });
const row = (header, ...values) => ({ type: 'tableRow', children: values.map((v) => cell(v, header)) });

test('an ordered list starts at its `start`, else at 1', () => {
  assert.equal(listStart({ type: 'list', ordered: true, start: 1 }), 1);
  assert.equal(listStart({ type: 'list', ordered: true, start: 4 }), 4);
  assert.equal(listStart({ type: 'list', ordered: true, start: 0 }), 0);
  assert.equal(listStart({ type: 'list', ordered: true }), 1);
  assert.equal(listStart({ type: 'list', ordered: true, start: '3' }), 1);
  assert.equal(listStart({ type: 'list', ordered: true, start: 2.5 }), 1);
});

test('an item opens with bold text only when its first paragraph starts with it', () => {
  assert.equal(opensWithStrong(item(para(strong('Open the invitation.'), text(' Use the link.')))), true);
  assert.equal(opensWithStrong(item(para(strong('Commit.')))), true);
  // Bold text after other text is a word in the sentence, not a title.
  assert.equal(opensWithStrong(item(para(text('Click '), strong('Approve'), text('.')))), false);
  assert.equal(opensWithStrong(item(para(text('Plain step.')), para(strong('Bold later.')))), false);
  assert.equal(opensWithStrong(item({ type: 'list', children: [] })), false);
  assert.equal(opensWithStrong(item()), false);
});

test("a table's header rows go in its head, the rest in its body", () => {
  const head = row(true, 'Section', 'What it holds');
  const body = [row(false, 'Provenance', 'Technical details'), row(false, 'Disclosures', 'How it was chosen')];
  assert.deepEqual(tableSections({ type: 'table', children: [head, ...body] }), { head: [head], body });
});

test('several header rows all go in the head', () => {
  const heads = [row(true, 'A', 'B'), row(true, 'a', 'b')];
  const body = [row(false, '1', '2')];
  assert.deepEqual(tableSections({ type: 'table', children: [...heads, ...body] }), { head: heads, body });
});

test('a table without a header row has an empty head', () => {
  const rows = [row(false, '1', '2'), row(true, 'A', 'B')];
  assert.deepEqual(tableSections({ type: 'table', children: rows }), { head: [], body: rows });
});

test('a row with a header cell and a data cell is a body row', () => {
  const mixed = { type: 'tableRow', children: [cell('Drafted by', true), cell('the engine', false)] };
  const rows = [row(true, 'Phase', 'Sync'), mixed];
  assert.deepEqual(tableSections({ type: 'table', children: rows }), { head: [rows[0]], body: [mixed] });
});

test('a table of header rows alone keeps them in its body', () => {
  const rows = [row(true, 'A', 'B')];
  assert.deepEqual(tableSections({ type: 'table', children: rows }), { head: [], body: rows });
  assert.deepEqual(tableSections({ type: 'table' }), { head: [], body: [] });
});
