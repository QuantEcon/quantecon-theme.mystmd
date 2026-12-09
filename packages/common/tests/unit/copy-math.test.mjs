/**
 * Unit tests for copyMathFormat.ts, the pure half of the maths copy handler:
 * how one expression is written on the clipboard, and how the selection's
 * runs of text are joined into plain text. Plain TypeScript with no DOM, run
 * under `node --test` with type stripping like i18n.test.mjs.
 *
 * Run with: npm run test:unit
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { joinTextRuns, texForClipboard, whiteSpaceOf } from '../../copyMathFormat.ts';

test('a lone number keeps its delimiters too, signs and decimals included', () => {
  assert.equal(texForClipboard('500', false), '$500$');
  assert.equal(texForClipboard('0.05', false), '$0.05$');
  assert.equal(texForClipboard('-1', false), '$-1$');
  assert.equal(texForClipboard('+3.5', false), '$+3.5$');
  assert.equal(texForClipboard(' 1000 ', false), '$1000$');
});

test('anything with structure keeps its delimiters', () => {
  assert.equal(texForClipboard('10^{-4}', false), '$10^{-4}$');
  assert.equal(texForClipboard('x = 1', false), '$x = 1$');
  assert.equal(texForClipboard('50{,}000', false), '$50{,}000$');
  assert.equal(texForClipboard('-x', false), '$-x$');
  assert.equal(texForClipboard('1e5', false), '$1e5$');
  assert.equal(texForClipboard('0, 1', false), '$0, 1$');
  // Macros are copied by name, as written.
  assert.equal(texForClipboard('\\Xsf', false), '$\\Xsf$');
});

test('display maths is always $$…$$, a lone number too', () => {
  assert.equal(texForClipboard('\\int_0^1 f', true), '$$\\int_0^1 f$$');
  assert.equal(texForClipboard('500', true), '$$500$$');
  assert.equal(texForClipboard('\n  a = b\n', true), '$$a = b$$');
});

test('an empty expression copies as nothing', () => {
  assert.equal(texForClipboard('', false), '');
  assert.equal(texForClipboard('  ', true), '');
});

test('white-space values map to how a run is folded', () => {
  assert.equal(whiteSpaceOf('normal'), 'collapse');
  assert.equal(whiteSpaceOf('nowrap'), 'collapse');
  assert.equal(whiteSpaceOf('pre-line'), 'pre-line');
  assert.equal(whiteSpaceOf('pre'), 'pre');
  assert.equal(whiteSpaceOf('pre-wrap'), 'pre');
  assert.equal(whiteSpaceOf('break-spaces'), 'pre');
});

const t = (text, whiteSpace = 'collapse') => ({ text, whiteSpace });
const br = (breaks) => ({ breaks });
const tab = { tab: true };

test('a sentence with an expression reads as one line', () => {
  assert.equal(
    joinTextRuns([t('an inline equation '), t('$e^{i\\pi} + 1 = 0$', 'pre'), t('.\nHere is a ')]),
    'an inline equation $e^{i\\pi} + 1 = 0$. Here is a'
  );
  assert.equal(
    joinTextRuns([t('After '), t('$500$', 'pre'), t(' iterations')]),
    'After $500$ iterations'
  );
});

test('paragraphs keep their blank line, other blocks a single break', () => {
  assert.equal(joinTextRuns([br(2), t('One.'), br(2), br(2), t('Two.'), br(2)]), 'One.\n\nTwo.');
  assert.equal(
    joinTextRuns([br(1), t('first'), br(1), br(1), t('second'), br(1)]),
    'first\nsecond'
  );
  // The larger count wins where breaks meet: a paragraph after a display.
  assert.equal(
    joinTextRuns([
      br(2),
      t('Display:'),
      br(2),
      br(1),
      br(1),
      t('$$x$$', 'pre'),
      br(1),
      br(1),
      br(2),
      t('Next'),
    ]),
    'Display:\n\n$$x$$\n\nNext'
  );
});

test('white space between blocks adds no breaks or spaces', () => {
  assert.equal(joinTextRuns([t('A'), br(2), t('\n  '), br(1), t('B')]), 'A\n\nB');
  assert.equal(joinTextRuns([t('  '), t('A ')]), 'A');
  assert.equal(joinTextRuns([t('A'), t(' '), t(' '), t('B')]), 'A B');
  assert.equal(joinTextRuns([t('A '), t(' B')]), 'A B');
  assert.equal(joinTextRuns([t('A   \n  B')]), 'A B');
  assert.equal(joinTextRuns([t('Line  '), br(1), t('  next')]), 'Line\nnext');
});

test('preformatted text keeps its spaces and newlines', () => {
  assert.equal(joinTextRuns([t('x  =  1\n  y', 'pre')]), 'x  =  1\n  y');
  assert.equal(joinTextRuns([t('a  b\n c', 'pre-line')]), 'a b\n c');
});

test('a line that ends in its own newline is not given a second', () => {
  // Code lines, each a block, all but the last ending in a newline.
  assert.equal(
    joinTextRuns([br(1), t('a = 1.0\n', 'pre'), br(1), br(1), t('    a = 2', 'pre'), br(1)]),
    'a = 1.0\n    a = 2'
  );
  // A paragraph after the code still gets its blank line.
  assert.equal(joinTextRuns([t('x = 1\n', 'pre'), br(2), t('Next')]), 'x = 1\n\nNext');
});

test('table cells are tab-separated, with no tab before a row break', () => {
  assert.equal(
    joinTextRuns([
      br(1),
      t('$r$', 'pre'),
      tab,
      t('interest'),
      tab,
      t('0.05'),
      tab,
      br(1),
      br(1),
      t('$c$', 'pre'),
      tab,
      t('consumption '),
      tab,
      br(1),
    ]),
    '$r$\tinterest\t0.05\n$c$\tconsumption'
  );
});

test('an empty cell keeps its tab, in the middle of a row or at its start', () => {
  // a | (empty) | c
  assert.equal(
    joinTextRuns([br(1), t('a'), tab, t('\n  '), tab, t('c'), tab, br(1)]),
    'a\t\tc'
  );
  // (empty) | b, on a later row and as the first row copied.
  assert.equal(
    joinTextRuns([br(1), t('a'), tab, t('b'), tab, br(1), br(1), tab, t('d'), tab, br(1)]),
    'a\tb\n\td'
  );
  assert.equal(joinTextRuns([br(1), tab, t('b'), tab, br(1)]), '\tb');
  assert.equal(joinTextRuns([br(1), tab, tab, t('$c$', 'pre'), tab, br(1)]), '\t\t$c$');
});

test('nothing but white space joins to an empty string', () => {
  assert.equal(joinTextRuns([]), '');
  assert.equal(joinTextRuns([br(2), t('  \n'), tab, br(1)]), '');
});
