/**
 * What the card and grid renderers read from mdast (app/cards.ts).
 * Requires Node 22.18+ or 23.6+ (type stripping).
 *
 * The nodes are as mystmd 1.15 writes them for `{card}` and `{grid}`: a
 * card's children are an optional `header`, its `cardTitle`, its body's
 * blocks and an optional `footer`; a grid carries `columns` (one to four
 * whole numbers from 1 to 12) and its `:class:` as `class`.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DEFAULT_RENDERERS } from 'myst-to-react';
import { cardParts, gridColumnClasses, isBoldLine, isPathGrid, opensInNewTab } from '../../app/cards.ts';

const text = (value) => ({ type: 'text', value });
const strong = (value) => ({ type: 'strong', children: [text(value)] });
const para = (...children) => ({ type: 'paragraph', children });
const title = (value) => ({ type: 'cardTitle', children: [text(value)] });
const header = (value) => ({ type: 'header', children: [para(text(value))] });
const footer = (value) => ({ type: 'footer', children: [para(text(value))] });

test("a card's parts: its header first, its footer last, and the rest as its body", () => {
  const card = {
    type: 'card',
    children: [header('Top'), title('日本語'), para(strong('Japanese')), para(text('Published')), footer('Foot')],
  };
  const { header: h, body, footer: f } = cardParts(card);
  assert.deepEqual(h, header('Top'));
  assert.deepEqual(body, [title('日本語'), para(strong('Japanese')), para(text('Published'))]);
  assert.deepEqual(f, footer('Foot'));
});

test('a card with no header or footer is all body', () => {
  const card = { type: 'card', children: [title('How an edition is built'), para(text('The two phases.'))] };
  assert.deepEqual(cardParts(card), { header: undefined, body: card.children, footer: undefined });
  assert.deepEqual(cardParts({ type: 'card' }), { header: undefined, body: [], footer: undefined });
});

test('a header or footer counts only in its own place', () => {
  // A footer first and a header last are body, as the stock renderer has them.
  const card = { type: 'card', children: [footer('a'), para(text('b')), header('c')] };
  assert.deepEqual(cardParts(card), { header: undefined, body: card.children, footer: undefined });
});

test('cardParts does not change the card', () => {
  const card = { type: 'card', children: [header('Top'), title('T'), footer('Foot')] };
  const before = structuredClone(card);
  cardParts(card);
  assert.deepEqual(card, before);
});

test('a bold line is a paragraph of bold text and nothing else', () => {
  assert.equal(isBoldLine(para(strong('Japanese'))), true);
  // Spaces around it are not text.
  assert.equal(isBoldLine(para(text(' '), strong('Japanese'), text('\n'))), true);
  assert.equal(isBoldLine(para(strong('French'), text(', published'))), false);
  assert.equal(isBoldLine(para(text('Published, '), strong('review under way'))), false);
  assert.equal(isBoldLine(para(strong('Simplified'), strong('Chinese'))), false);
  assert.equal(isBoldLine(para(text('Published'))), false);
  assert.equal(isBoldLine(para()), false);
  assert.equal(isBoldLine({ type: 'paragraph' }), false);
  // Only a paragraph: not a heading or a bold node on its own.
  assert.equal(isBoldLine({ type: 'heading', depth: 3, children: [strong('Japanese')] }), false);
  assert.equal(isBoldLine(strong('Japanese')), false);
  assert.equal(isBoldLine(title('日本語')), false);
});

/** The cards' links as mystmd 1.15 writes them: a page, an address, a file, and the rest. */
const LINKS = [
  { url: '/how-it-works', internal: true },
  { url: 'https://quantecon.github.io/project-translation/languages/ja.html' },
  { url: 'http://example.org/' },
  { url: '/suggestion-button-d2be178611b5c1528def7532a6374734.svg', static: true },
  { url: 'http://localhost:3100/suggestion-button-d2be178611b5c1528def7532a6374734.svg', static: true },
  { url: '#a-section' },
  { url: 'mailto:someone@example.org' },
  { url: '', static: true },
  {},
];

test('a card opens in a new tab when it links to an address or a file', () => {
  assert.deepEqual(
    LINKS.map((link) => opensInNewTab({ type: 'card', children: [], ...link })),
    [false, true, true, true, true, false, false, false, false],
  );
});

test("a card opens in a new tab exactly where the stock card's link does", () => {
  const Card = DEFAULT_RENDERERS.card.base;
  for (const link of LINKS) {
    const node = { type: 'card', children: [], ...link };
    const html = renderToStaticMarkup(createElement(Card, { node }));
    assert.equal(opensInNewTab(node), /target="_blank"/.test(html), JSON.stringify(link));
  }
});

test('a reading path is a grid with the class `path`', () => {
  assert.equal(isPathGrid({ type: 'grid', class: 'path', columns: [1, 2, 2, 2] }), true);
  assert.equal(isPathGrid({ type: 'grid', class: 'wide path', columns: [2] }), true);
  assert.equal(isPathGrid({ type: 'grid', class: ' path  wide ' }), true);
  assert.equal(isPathGrid({ type: 'grid', columns: [2, 2, 3, 5] }), false);
  assert.equal(isPathGrid({ type: 'grid', class: 'paths' }), false);
  assert.equal(isPathGrid({ type: 'grid', class: 'my-path' }), false);
  // The class on another node does not make it a path.
  assert.equal(isPathGrid({ type: 'card', class: 'path' }), false);
  assert.equal(isPathGrid({ type: 'div', class: 'path' }), false);
});

/** The column classes of the stock grid renderer (myst-to-react) for these counts. */
function stockColumnClasses(columns) {
  const Grid = DEFAULT_RENDERERS.grid.base;
  const html = renderToStaticMarkup(createElement(Grid, { node: { type: 'grid', columns, children: [] } }));
  const cls = /class="([^"]*)"/.exec(html)[1].split(' ');
  return cls.filter((c) => /grid-cols-/.test(c)).join(' ');
}

test("a path's columns are the stock grid's for the same counts", () => {
  const counts = [
    [1, 2, 2, 2],
    [2, 2, 3, 5],
    [12, 1, 7, 9],
    [1],
    [3],
    [12],
    [2, 4],
    [1, 2, 3],
    [],
    undefined,
  ];
  for (const columns of counts) {
    assert.equal(gridColumnClasses(columns), stockColumnClasses(columns), JSON.stringify(columns));
  }
  assert.equal(gridColumnClasses([1, 2, 2, 2]), 'grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-2');
});

test('a count mystmd would not write is 3, the stock default', () => {
  assert.equal(gridColumnClasses([0]), 'grid-cols-3');
  assert.equal(gridColumnClasses(['2']), 'grid-cols-3');
  assert.equal(gridColumnClasses([1, 2.5, 2, 13]), 'grid-cols-1 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3');
  assert.equal(gridColumnClasses('1 2 2 2'), 'grid-cols-3');
});
