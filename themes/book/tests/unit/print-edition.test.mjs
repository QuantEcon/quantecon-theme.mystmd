/**
 * The cover's print-edition card, from the site part `print_edition`
 * (app/printEdition.ts). Requires Node 22.18+ or 23.6+ (type stripping).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  PRINT_EDITION_LABEL,
  printEditionLabel,
  showsPrintEditionCell,
  splitPrintEdition,
} from '../../app/printEdition.ts';

const at = (line) => ({ start: { line, column: 1 }, end: { line, column: 1 } });
const text = (value, line) => ({ type: 'text', value, ...(line ? { position: at(line) } : {}) });
const p = (...children) => ({ type: 'paragraph', children });
const link = (url, label) => ({ type: 'link', url, children: [text(label, 1)] });
/** A list item as mystmd gives one: its content in a paragraph. */
const item = (...children) => ({ type: 'listItem', spread: true, children: [p(...children)] });
const list = (...children) => ({ type: 'list', ordered: false, children });
/** A part as mystmd gives it in `config.parts.<id>.mdast`: a root holding one block. */
const part = (...children) => ({
  type: 'root',
  children: [{ type: 'block', data: { part: 'print_edition' }, children }],
});

const CAMBRIDGE = 'https://www.cambridge.org/core/books/economic-networks/2684D7986C7E48A82A762DFEEEA49B46';
const AMAZON = 'https://www.amazon.com/Economic-Networks-Theory-Computation-53/dp/1009456369/';
const DOI = 'https://doi.org/10.1017/9781009456340';
const publisher = p({ type: 'strong', children: [text('Cambridge University Press, 2024', 1)] });
const series = p(text('Structural Analysis in the Social Sciences · ', 3), link(DOI, 'doi:10.1017/9781009456340'));
const networks = part(
  publisher,
  series,
  list(item(link(CAMBRIDGE, 'Buy from Cambridge')), item(link(AMAZON, 'Buy on Amazon'))),
);

test("Economic Networks' part: the prose as written, then the list's links as buttons", () => {
  const card = splitPrintEdition(networks);
  assert.deepEqual(card.prose, [publisher, series]);
  assert.deepEqual(
    card.links.map((l) => [l.url, l.children[0].value]),
    [
      [CAMBRIDGE, 'Buy from Cambridge'],
      [AMAZON, 'Buy on Amazon'],
    ],
  );
});

test('no part, an empty part or an empty block: no card', () => {
  assert.equal(splitPrintEdition(undefined), undefined);
  assert.equal(splitPrintEdition({ type: 'root', children: [] }), undefined);
  assert.equal(splitPrintEdition(part()), undefined);
  assert.equal(splitPrintEdition(part(text('\n'))), undefined);
});

test('a part of only links is all buttons', () => {
  const card = splitPrintEdition(part(list(item(link(CAMBRIDGE, 'Buy')))));
  assert.deepEqual(card.prose, []);
  assert.deepEqual(
    card.links.map((l) => l.url),
    [CAMBRIDGE],
  );
});

test('a tight item, its link not in a paragraph, is a button too', () => {
  const tight = { type: 'listItem', children: [link(CAMBRIDGE, 'Buy'), text(' ')] };
  assert.equal(splitPrintEdition(part(publisher, list(tight))).links.length, 1);
});

test('a list that is not all links stays a list in the prose', () => {
  for (const odd of [
    // An item with words beside its link.
    item(link(CAMBRIDGE, 'Cambridge'), text(', in hardback', 1)),
    // An item with two links.
    item(link(CAMBRIDGE, 'Cambridge'), link(AMAZON, 'Amazon')),
    // An item of words alone.
    item(text('Out of print', 1)),
  ]) {
    const trailing = list(item(link(AMAZON, 'Buy on Amazon')), odd);
    const card = splitPrintEdition(part(publisher, trailing));
    assert.deepEqual(card.links, []);
    assert.deepEqual(card.prose, [publisher, trailing]);
  }
});

test('a comment after the links, or between items, does not stop them being buttons', () => {
  const comment = { type: 'comment', value: ' The Amazon link is the US store.' };
  const links = list(item(link(CAMBRIDGE, 'Buy from Cambridge')), comment, item(link(AMAZON, 'Buy on Amazon')));
  const card = splitPrintEdition(part(publisher, links, comment, text('\n')));
  assert.deepEqual(card.prose, [publisher]);
  assert.deepEqual(
    card.links.map((l) => l.url),
    [CAMBRIDGE, AMAZON],
  );
});

test('a link that is not to an absolute http(s) URL leaves the list a list', () => {
  for (const url of ['/contents/', 'ch-one.md', '#contents', 'mailto:sales@example.org', '//example.org/buy']) {
    const trailing = list(item(link(CAMBRIDGE, 'Buy from Cambridge')), item(link(url, 'Elsewhere')));
    const card = splitPrintEdition(part(publisher, trailing));
    assert.deepEqual(card.links, [], url);
    assert.deepEqual(card.prose, [publisher, trailing], url);
  }
  // http and https, in any case, are buttons.
  const web = list(item(link('http://example.org/buy', 'Buy')), item(link('HTTPS://example.org/buy', 'Buy')));
  assert.equal(splitPrintEdition(part(web)).links.length, 2);
});

test('only a list at the end becomes buttons', () => {
  const links = list(item(link(CAMBRIDGE, 'Buy from Cambridge')));
  const card = splitPrintEdition(part(links, publisher));
  assert.deepEqual(card.links, []);
  assert.deepEqual(card.prose, [links, publisher]);
});

test('the part is not changed', () => {
  const before = JSON.stringify(networks);
  splitPrintEdition(networks);
  assert.equal(JSON.stringify(networks), before);
});

// With doi.org reachable, mystmd makes a link to a DOI it knows a narrative
// citation (myst-cli's transformLinkedDOIs): the node becomes a `cite`,
// keeping the link's `url`, and a DOI as its text is replaced by the
// citation's (transformCitations), which has no position in the source. A
// part has no references to resolve it against, so the card links the DOI.
const resolved = (children) => ({
  type: 'cite',
  kind: 'narrative',
  label: 'Sargent_2024',
  identifier: DOI,
  url: DOI,
  children,
});

test('a DOI mystmd made a citation is the link again, with its DOI as the text', () => {
  const made = p(
    text('Structural Analysis in the Social Sciences · ', 3),
    resolved([text('Sargent & Stachurski (2024)')]),
  );
  const [, line] = splitPrintEdition(part(publisher, made)).prose;
  assert.deepEqual(line.children[1], { type: 'link', url: DOI, children: [text('doi:10.1017/9781009456340')] });
  // Its first child is untouched.
  assert.deepEqual(line.children[0], made.children[0]);
});

test('the link mystmd made a citation keeps its key, and its DOI text has one', () => {
  const made = p({ ...resolved([text('Sargent & Stachurski (2024)')]), key: 'q0UyThrRAk' });
  const [line] = splitPrintEdition(part(made)).prose;
  assert.equal(line.children[0].key, 'q0UyThrRAk');
  assert.equal(line.children[0].children[0].key, 'q0UyThrRAk-doi');
});

test('a link written as raw HTML, its words without a position, shows its DOI', () => {
  const made = p(resolved([text('doi:10.1017/9781009456340')]));
  const [line] = splitPrintEdition(part(made)).prose;
  assert.deepEqual(line.children[0].children, [text('doi:10.1017/9781009456340')]);
});

test("with no DOI in its URL, a link mystmd made a citation keeps mystmd's text", () => {
  // With `infer_dois_from_urls`, mystmd can find a DOI behind a publisher's
  // page whose URL does not show it.
  const page = 'https://www.cambridge.org/core/books/economic-networks/2684D7986C7E48A82A762DFEEEA49B46';
  const made = p({ ...resolved([text('Sargent & Stachurski (2024)')]), url: page, identifier: page });
  const [line] = splitPrintEdition(part(made)).prose;
  assert.deepEqual(line.children[0], { type: 'link', url: page, children: [text('Sargent & Stachurski (2024)')] });
});

test('a DOI in a publisher URL, escaped or not, is the text', () => {
  for (const url of [
    'https://www.cambridge.org/core/product/identifier/10.1017%2F9781009456340',
    'https://dx.doi.org/10.1017/9781009456340?via=card',
  ]) {
    const made = p({ ...resolved([text('Sargent & Stachurski (2024)')]), url, identifier: url });
    const [line] = splitPrintEdition(part(made)).prose;
    assert.deepEqual(line.children[0].children, [text('doi:10.1017/9781009456340')], url);
  }
});

test('an escaped ? or # inside a DOI stays part of it; a real query or fragment ends it', () => {
  for (const [url, expected] of [
    ['https://doi.org/10.1000/a%23b', 'doi:10.1000/a#b'],
    ['https://doi.org/10.1000/a%3Fb?via=card', 'doi:10.1000/a?b'],
    ['https://doi.org/10.1000/ab#page=3', 'doi:10.1000/ab'],
  ]) {
    const made = p({ ...resolved([text('Someone (2024)')]), url, identifier: url });
    const [line] = splitPrintEdition(part(made)).prose;
    assert.deepEqual(line.children[0].children, [text(expected)], url);
    // The link keeps its URL as written.
    assert.equal(line.children[0].url, url);
  }
});

test("a DOI mystmd made a citation keeps the author's own words", () => {
  const made = p(resolved([text('Cambridge Core', 3)]));
  const [line] = splitPrintEdition(part(made)).prose;
  assert.deepEqual(line.children[0], { type: 'link', url: DOI, children: [text('Cambridge Core', 3)] });
});

test('a citation by label is left as it is', () => {
  const cite = { type: 'cite', kind: 'narrative', label: 'sargent2024', children: [text('Sargent (2024)')] };
  assert.deepEqual(splitPrintEdition(part(p(cite))).prose, [p(cite)]);
});

test("the label: the site's option, else the theme's", () => {
  assert.equal(PRINT_EDITION_LABEL, 'The printed book');
  assert.equal(printEditionLabel(undefined), 'The printed book');
  assert.equal(printEditionLabel(''), 'The printed book');
  assert.equal(printEditionLabel('  '), 'The printed book');
  assert.equal(printEditionLabel('In print'), 'In print');
  assert.equal(printEditionLabel(' Print edition '), 'Print edition');
});

test("the facts strip's Print edition cell: the DOI without the card, not with it", () => {
  const doi = '10.1017/9781009456340';
  // No part, or an empty one: no card, so the strip keeps the DOI (book-v0.1.2).
  assert.equal(showsPrintEditionCell(doi, undefined), true);
  assert.equal(showsPrintEditionCell(doi, part()), true);
  // The card carries the edition: the strip drops the cell (Matt, 2026-12-17).
  assert.equal(showsPrintEditionCell(doi, networks), false);
  // No DOI, no cell, either way.
  assert.equal(showsPrintEditionCell(undefined, undefined), false);
  assert.equal(showsPrintEditionCell('', networks), false);
});
