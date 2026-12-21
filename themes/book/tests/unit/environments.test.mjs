/**
 * Whether a theorem environment's label runs on into its body
 * (app/environments.ts): into a first paragraph, and over nothing else; never
 * for an algorithm. `body` is the environment's children after its title, in
 * the shape mystmd gives a `proof` node's. Requires Node 22.18+ or 23.6+
 * (type stripping).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { labelRunsIn } from '../../app/environments.ts';

const text = (value) => ({ type: 'text', value });
const paragraph = (value) => ({ type: 'paragraph', children: [text(value)] });
const item = (value) => ({ type: 'listItem', spread: true, children: [paragraph(value)] });
const list = (ordered, ...children) => ({ type: 'list', ordered, start: ordered ? 1 : undefined, children });
const math = (value) => ({ type: 'math', value });
const code = (value) => ({ type: 'code', lang: 'python', value });
const comment = (value) => ({ type: 'comment', value });

test('a body that opens with a paragraph runs on from the label', () => {
  assert.equal(labelRunsIn('theorem', [paragraph('A contraction has a unique fixed point.')]), true);
  assert.equal(labelRunsIn('proof', [paragraph('Iterate.'), math('x = Tx')]), true);
  assert.equal(labelRunsIn('definition', [paragraph('A set is closed if'), list(false, item('it is'))]), true);
});

test('a body that opens with a list, display maths or code takes the line below the label', () => {
  assert.equal(labelRunsIn('assumption', [list(false, item('the space is complete'))]), false);
  assert.equal(labelRunsIn('theorem', [list(true, item('first')), paragraph('Then')]), false);
  assert.equal(labelRunsIn('remark', [math('d(Tx, Ty) \\le \\beta d(x, y)'), paragraph('so')]), false);
  assert.equal(labelRunsIn('example', [code('x = 1')]), false);
});

test('an algorithm takes its title on a line of its own, whatever its body opens with', () => {
  // A numbered list with a numbered list nested in its second step, as the
  // LaTeX converter writes an algorithm.
  const loop = { type: 'listItem', spread: true, children: [paragraph('for each i:'), list(true, item('compute x'))] };
  const steps = list(true, item('set m'), loop, item('return m'));
  assert.equal(labelRunsIn('algorithm', [steps]), false);
  assert.equal(labelRunsIn('algorithm', [paragraph('Input: a graph.'), steps]), false);
});

test('a comment before the first paragraph is passed over, since it renders nothing', () => {
  assert.equal(labelRunsIn('lemma', [comment('a note to the author'), paragraph('Every orbit converges.')]), true);
  assert.equal(labelRunsIn('lemma', [comment('a note to the author'), list(false, item('one'))]), false);
});

test('an empty body, or none, does not run on', () => {
  assert.equal(labelRunsIn('theorem', []), false);
  assert.equal(labelRunsIn('theorem', undefined), false);
  assert.equal(labelRunsIn(undefined, [comment('only a comment')]), false);
  assert.equal(labelRunsIn(undefined, [paragraph('A kind-less proof node.')]), true);
});
