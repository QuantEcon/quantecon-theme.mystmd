// The manual icon (app/icon.ts), the header's mark: drawn on a 24-unit grid
// in 2-unit strokes, so it holds at 16px, inside its box with its strokes'
// width to spare, filling most of it, and with no colour or text of its
// own: the stylesheet strokes it in one token (styles/shell.css).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ICON_PATHS, ICON_STROKE, ICON_VIEWBOX } from '../../app/icon.ts';

/**
 * The points a path's commands reach, in absolute units: the ends of its
 * moves, lines and arcs. Only the commands the icon uses (M, L, H, V, A, Z,
 * absolute or relative) are read; any other fails the test.
 */
function points(d) {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)/g);
  const out = [];
  let [x, y] = [0, 0];
  let command;
  for (let i = 0; i < tokens.length; ) {
    if (/[a-zA-Z]/.test(tokens[i])) command = tokens[i++];
    const relative = command === command.toLowerCase();
    const take = (n) => tokens.slice(i, (i += n)).map(Number);
    switch (command.toUpperCase()) {
      case 'M':
      case 'L': {
        const [a, b] = take(2);
        [x, y] = relative ? [x + a, y + b] : [a, b];
        break;
      }
      case 'H': {
        const [a] = take(1);
        x = relative ? x + a : a;
        break;
      }
      case 'V': {
        const [b] = take(1);
        y = relative ? y + b : b;
        break;
      }
      case 'A': {
        const [, , , , , a, b] = take(7);
        [x, y] = relative ? [x + a, y + b] : [a, b];
        break;
      }
      case 'Z':
        continue;
      default:
        assert.fail(`the icon uses a ${command} command, which this test does not read`);
    }
    out.push([x, y]);
  }
  return out;
}

const ALL = ICON_PATHS.flatMap(points);
const xs = ALL.map(([x]) => x);
const ys = ALL.map(([, y]) => y);

test('the icon is drawn on a 24-unit grid, in 2-unit strokes', () => {
  assert.equal(ICON_VIEWBOX, '0 0 24 24');
  assert.equal(ICON_STROKE, 2);
});

test('every point is inside the box with half a stroke to spare, so no stroke is cut off', () => {
  const half = ICON_STROKE / 2;
  for (const [x, y] of ALL) {
    assert.ok(x >= half && x <= 24 - half && y >= half && y <= 24 - half, `(${x}, ${y})`);
  }
});

test('the icon fills most of its box, so it reads at 16px', () => {
  assert.ok(Math.max(...ys) - Math.min(...ys) >= 16, `height ${Math.max(...ys) - Math.min(...ys)}`);
  assert.ok(Math.max(...xs) - Math.min(...xs) >= 12, `width ${Math.max(...xs) - Math.min(...xs)}`);
});

test('every point is on the grid or halfway between, so the strokes fall on whole pixels at 24px', () => {
  for (const [x, y] of ALL) assert.ok(Number.isInteger(x * 2) && Number.isInteger(y * 2), `(${x}, ${y})`);
});

test('the icon names no colour and holds no text: its one colour is the stylesheet\'s', () => {
  const source = readFileSync(new URL('../../app/icon.ts', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(source, /#[0-9a-f]{3,8}\b|rgb\(|fill|<text/i);
  const component = readFileSync(new URL('../../app/components/ManualIcon.tsx', import.meta.url), 'utf8');
  assert.match(component, /stroke="currentColor"/);
  assert.match(component, /fill="none"/);
  assert.match(component, /aria-hidden="true"/);
  assert.match(component, /focusable="false"/);
});
