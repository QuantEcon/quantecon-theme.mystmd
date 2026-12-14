// QuantEcon's logo (packages/common/logo.ts), as the footer's credit draws
// it (packages/common/components/QuantEconLogo.tsx), against its source:
// tests/fixture/logos/qe-menubar-logo.svg, a byte-for-byte copy of
// QuantEcon/website's assets/img/qe-menubar-logo.svg (blob b1c80eb, last
// changed in 1928770, 2019-09-23), which the fixture manual also shows at
// the foot of its contents (its `logo` option). Every bar, colour and letter
// is the source's, and the whole logo's box is the source's.
//
// The fixture's dark-scheme logo (`logo_dark`), logos/qe-logo-large.png, is
// a byte-for-byte copy of the same repository's assets/img/qe-logo-large.png
// (blob 19ffce3, last changed in 1928770): QuantEcon's bars alone, which
// read on the dark page. QuantEcon/website has no light-on-dark logo with
// the wordmark, whose paths have no fill and draw black.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { LOGO_VIEWBOX, MARK, WORDMARK, WORDMARK_TRANSFORM } from '../../../../packages/common/logo.ts';
import { parseSvg } from '../../app/svg.ts';

const LOGOS = new URL('../fixture/logos/', import.meta.url);
const SOURCE = parseSvg(readFileSync(new URL('qe-menubar-logo.svg', LOGOS), 'utf8'));

/** A file's git blob id, as `git hash-object` gives it. */
function blob(file) {
  const bytes = readFileSync(new URL(file, LOGOS));
  return createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
}

test("the fixture's logos are byte-for-byte copies of QuantEcon/website's", () => {
  assert.equal(blob('qe-menubar-logo.svg'), 'b1c80eb2802a0568734638f0d437872c2f1d0a4e');
  assert.equal(blob('qe-logo-large.png'), '19ffce3165ce72e93d86cdc6d8dfb2a749fa3379');
});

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
