// The theme's favicon, served when a site sets no `favicon` option
// (app/routes/[favicon.ico].tsx): app/favicon.svg draws the manual icon
// (app/icon.ts) in white on a tile of the light accent, and app/favicon.ico
// holds that tile at 16 and 32px.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ICON_PATHS } from '../../app/icon.ts';
import { parseSvg } from '../../app/svg.ts';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url));
const SVG = parseSvg(read('app/favicon.svg').toString('utf8'));
const attrs = (el) => Object.fromEntries(el.attrs);
const elements = (el) => el.children.filter((c) => typeof c !== 'string');

/** The light scheme's `--qm-accent`, from styles/tokens.css. */
function lightAccent() {
  const css = read('styles/tokens.css').toString('utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const root = /:root\s*\{([^}]*)\}/.exec(css)[1];
  return /--qm-accent:\s*([^;]+);/.exec(root)[1].trim();
}

test("the favicon's tile is the light accent, and the icon on it is the manual icon's outlines, in white", () => {
  const [tile, glyph] = elements(SVG);
  assert.equal(attrs(SVG).viewBox, '0 0 24 24');
  assert.equal(tile.name, 'rect');
  assert.equal(attrs(tile).fill, lightAccent());
  assert.equal(glyph.name, 'g');
  const g = attrs(glyph);
  assert.equal(g.stroke, '#fff');
  assert.equal(g.fill, 'none');
  assert.deepEqual(
    elements(glyph).map((p) => attrs(p).d),
    ICON_PATHS,
  );
});

test('the icon is centred on its tile', () => {
  const [, glyph] = elements(SVG);
  const m = /^translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)$/.exec(attrs(glyph).transform);
  assert.ok(m, attrs(glyph).transform);
  const [x, y, scale] = m.slice(1).map(Number);
  assert.equal(x, y);
  assert.ok(Math.abs(x - 12 * (1 - scale)) < 1e-9, `translate ${x} for scale ${scale}`);
});

test('favicon.ico holds the tile at 16 and 32px', () => {
  const ico = read('app/favicon.ico');
  // ICONDIR: reserved 0, type 1 (an icon), then the number of images.
  assert.equal(ico.readUInt16LE(0), 0);
  assert.equal(ico.readUInt16LE(2), 1);
  const count = ico.readUInt16LE(4);
  // Each ICONDIRENTRY is 16 bytes, its first two its width and height.
  const sizes = Array.from({ length: count }, (_, i) => [ico[6 + 16 * i], ico[7 + 16 * i]]);
  assert.deepEqual(sizes, [
    [16, 16],
    [32, 32],
  ]);
});
