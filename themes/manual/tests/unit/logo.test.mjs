// QuantEcon's logo (app/logo.ts), as the header and footer draw it
// (app/components/QuantEconLogo.tsx): the mark's sixteen bars in the
// brand's four colours, the header's box cropped to them, and the whole
// logo's box, the source's, as tall as the mark, with the wordmark after it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOGO_VIEWBOX, MARK, MARK_VIEWBOX, WORDMARK } from '../../app/logo.ts';

/** A viewBox as four numbers. */
const box = (viewBox) => viewBox.split(' ').map(Number);

test("the mark is four bars in each of the brand's colours, left to right: red, yellow, green, blue", () => {
  assert.deepEqual(
    MARK.map((group) => group.fill),
    ['#d25664', '#ffc836', '#6dae5c', '#1665ad'],
  );
  for (const group of MARK) assert.equal(group.bars.length, 4, `${group.fill}: four bars`);
  const xs = MARK.flatMap((group) => group.bars.map(([x]) => x));
  const ascending = (a, b) => a - b;
  assert.deepEqual(xs, [...xs].sort(ascending), 'the bars run left to right');
});

test("the header's box is cropped to the bars, with no margin", () => {
  const bars = MARK.flatMap((group) => group.bars);
  const round = (n) => Math.round(n * 100) / 100;
  assert.deepEqual(box(MARK_VIEWBOX), [
    Math.min(...bars.map(([x]) => x)),
    Math.min(...bars.map(([, y]) => y)),
    round(Math.max(...bars.map(([x, , w]) => x + w))),
    round(Math.max(...bars.map(([, y, , h]) => y + h))),
  ]);
});

test("the whole logo's box is the mark's, as tall, widened for the wordmark's nine letters", () => {
  const [mx, my, mw, mh] = box(MARK_VIEWBOX);
  const [lx, ly, lw, lh] = box(LOGO_VIEWBOX);
  assert.deepEqual([lx, ly, lh], [mx, my, mh]);
  assert.ok(lw > mw, 'the wordmark follows the mark');
  assert.equal(WORDMARK.length, 'QuantEcon'.length);
});
