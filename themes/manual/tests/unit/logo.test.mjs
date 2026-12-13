// QuantEcon's logo (app/logo.ts), as the header and footer draw it
// (app/components/QuantEconLogo.tsx), against its source:
// fixtures/qe-menubar-logo.svg, a byte-for-byte copy of QuantEcon/website's
// assets/img/qe-menubar-logo.svg (blob b1c80eb, last changed in 1928770,
// 2019-09-23). Every bar, colour and letter is the source's, the header's
// box is cropped to the bars, and the whole logo's box is the source's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LOGO_VIEWBOX, MARK, MARK_VIEWBOX, WORDMARK, WORDMARK_TRANSFORM } from '../../app/logo.ts';
import { parseSvg } from '../../app/svg.ts';

const SOURCE = parseSvg(readFileSync(new URL('./fixtures/qe-menubar-logo.svg', import.meta.url), 'utf8'));

/** An element's attributes, as an object. */
const attrs = (el) => Object.fromEntries(el.attrs);
/** The source's child elements named `name`, in order. */
const children = (name) => SOURCE.children.filter((c) => typeof c !== 'string' && c.name === name);
/** The source's stylesheet, `<defs><style>…</style></defs>`. */
const STYLE = children('defs')[0].children[0].children.join('');
/** Its `.cls-N{fill:#…;}` rules, by class. */
const FILLS = Object.fromEntries(
  [...STYLE.matchAll(/\.(cls-\d+)\{fill:(#[0-9a-f]{6});\}/g)].map(([, cls, fill]) => [cls, fill]),
);
/** A viewBox as four numbers. */
const box = (viewBox) => viewBox.split(' ').map(Number);

test("the mark's bars are the source's sixteen rects: each one's place, size and colour, in order", () => {
  const source = children('rect').map((rect) => {
    const a = attrs(rect);
    return { fill: FILLS[a.class], bar: [Number(a.x ?? 0), Number(a.y ?? 0), Number(a.width), Number(a.height)] };
  });
  assert.equal(source.length, 16);
  const ours = MARK.flatMap(({ fill, bars }) => bars.map((bar) => ({ fill, bar: [...bar] })));
  assert.deepEqual(ours, source);
});

test("the mark's four colours are the brand's, left to right: red, yellow, green, blue", () => {
  assert.deepEqual(
    MARK.map((group) => group.fill),
    ['#d25664', '#ffc836', '#6dae5c', '#1665ad'],
  );
  assert.deepEqual(Object.values(FILLS), ['#d25664', '#ffc836', '#6dae5c', '#1665ad']);
});

test("the wordmark is the source's nine paths, each outline as written, under the source's one transform", () => {
  const paths = children('path').map(attrs);
  assert.equal(paths.length, 9);
  const outlines = paths.map((p) => p.d);
  assert.deepEqual(WORDMARK, outlines);
  for (const p of paths) {
    assert.equal(p.transform, WORDMARK_TRANSFORM);
    assert.equal(p.class, undefined, 'a wordmark path has no class, so no fill of its own');
  }
});

test("the whole logo's box is the source's", () => {
  assert.equal(LOGO_VIEWBOX, attrs(SOURCE).viewBox);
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
