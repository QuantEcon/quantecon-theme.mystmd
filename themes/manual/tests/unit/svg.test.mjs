/**
 * The SVG parser, sanitiser and id prefixer that place a diagram inline
 * (app/svg.ts). Requires Node 22.18+ or 23.6+ (type stripping).
 *
 * Two fixture files: fixtures/hostile.svg holds everything the sanitiser
 * must remove beside what it keeps, and fixtures/references.svg every kind
 * of id and reference the prefixer rewrites. The output is read back with
 * the same parser, so the checks are on elements and attributes, not on
 * the text of the markup.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseSvg, prefixSvg, sanitizeSvg, SvgParseError } from '../../app/svg.ts';

const fixture = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const HOSTILE = fixture('hostile.svg');
const REFERENCES = fixture('references.svg');

/** The sanitised markup with `prefix`, which must have been accepted. */
function inline(markup, prefix = 'p-', opts = {}) {
  const result = sanitizeSvg(markup, opts);
  assert.equal(result.ok, true, result.reason);
  return prefixSvg(result.parts, prefix);
}

/** Every element of a parsed tree, in document order. */
function elements(el) {
  return [el, ...el.children.filter((c) => typeof c !== 'string').flatMap(elements)];
}
const attr = (el, name) => el.attrs.find(([k]) => k === name)?.[1];
const text = (el) => el.children.map((c) => (typeof c === 'string' ? c : text(c))).join('');

/** Every reference an inlined diagram makes to an id, as [attribute, target]. */
function references(root) {
  const out = [];
  for (const el of elements(root)) {
    for (const [name, value] of el.attrs) {
      if ((name === 'href' || name === 'xlink:href') && value.startsWith('#')) out.push([name, value.slice(1)]);
      for (const m of value.matchAll(/url\(\s*(['"]?)#([^'")]*)\1\s*\)/g)) out.push([name, m[2]]);
      if (name === 'aria-labelledby' || name === 'aria-describedby') {
        for (const id of value.split(/\s+/)) out.push([name, id]);
      }
    }
  }
  return out;
}
const idsOf = (root) => elements(root).map((el) => attr(el, 'id')).filter(Boolean);

// ---------- the parser ----------

test('the parser reads elements, attributes, text, CDATA and references', () => {
  const root = parseSvg(
    '﻿<?xml version="1.0"?>\n<!DOCTYPE svg [\n  <!-- a comment ] > -->\n  <!ENTITY unused "x">\n]>\n' +
      `<svg a='1' b="x &amp; &lt;y&gt; &#65;&#x42;"><!-- c --><text>one &quot;two&quot; <![CDATA[<three>]]></text><g/></svg>\n<!-- after -->`,
  );
  assert.equal(root.name, 'svg');
  assert.deepEqual(root.attrs, [
    ['a', '1'],
    ['b', 'x & <y> AB'],
  ]);
  assert.equal(text(root), 'one "two" <three>');
  assert.deepEqual(
    elements(root).map((e) => e.name),
    ['svg', 'text', 'g'],
  );
});

test('the parser turns tabs and line breaks in an attribute into spaces', () => {
  assert.equal(attr(parseSvg('<svg d="M0 0\n\tL1 1\r\nz"/>'), 'd'), 'M0 0  L1 1 z');
});

test('the parser rejects markup that is not a well-formed SVG file', () => {
  const bad = {
    'an unclosed element': '<svg><g></svg>',
    'a stray closing tag': '<svg></g></svg>',
    'an element left open at the end': '<svg><g>',
    'two root elements': '<svg/><svg/>',
    'text outside the root': 'hello <svg/>',
    'an unquoted attribute': '<svg width=10/>',
    'a duplicate attribute': '<svg a="1" a="2"/>',
    'a < in an attribute': '<svg a="<"/>',
    'a bare &': '<svg><text>a & b</text></svg>',
    'an entity the doctype declares': '<!DOCTYPE svg [<!ENTITY ns "x">]><svg a="&ns;"/>',
    'a character reference to no character': '<svg><text>&#0;</text></svg>',
    'a declaration inside the root': '<svg><!ELEMENT x ANY></svg>',
    'an unclosed comment': '<svg><!-- </svg>',
    'no root element': '<?xml version="1.0"?>',
    'nesting past 256 levels': `<svg>${'<g>'.repeat(300)}${'</g>'.repeat(300)}</svg>`,
  };
  for (const [what, markup] of Object.entries(bad)) {
    assert.throws(() => parseSvg(markup), SvgParseError, what);
    const result = sanitizeSvg(markup);
    assert.equal(result.ok, false, what);
    assert.match(result.reason, /^its markup does not parse: /, what);
  }
});

test('a file whose root element is not <svg> is not placed inline', () => {
  assert.deepEqual(sanitizeSvg('<html/>'), { ok: false, reason: 'its root element is <html>, not <svg>' });
});

// ---------- the sanitiser (fixtures/hostile.svg) ----------

test('the sanitiser removes the prolog, doctype, comments, scripts and foreignObject', () => {
  const out = inline(HOSTILE);
  assert.ok(out.startsWith('<svg '), 'the markup starts with the <svg> element');
  for (const gone of ['<?xml', '<!DOCTYPE', '<!--', 'CDATA', '<script', 'foreignObject']) {
    assert.ok(!out.includes(gone), `no ${gone}`);
  }
  // The one `alert(` left is the CDATA section's, as escaped text.
  assert.equal(out.split('alert(').length, 2);
  assert.ok(out.includes("&lt;script&gt;alert('cdata')"));
  const names = new Set(elements(parseSvg(out)).map((el) => el.name));
  for (const name of ['script', 'foreignObject', 'div', 'img', 'p', 'iframe', 'set', 'animate', 'metadata']) {
    assert.ok(!names.has(name), `no <${name}>`);
  }
  assert.ok(![...names].some((n) => n.includes(':')), 'no element of another vocabulary (sodipodi:namedview)');
});

test('the sanitiser removes every event handler, whatever its case', () => {
  const root = parseSvg(inline(HOSTILE));
  const handlers = elements(root).flatMap((el) => el.attrs.filter(([k]) => /^on/i.test(k)));
  assert.deepEqual(handlers, []);
  assert.equal(attr(root, 'autofocus'), undefined);
});

test('the sanitiser keeps only links to fragments: no external or javascript: href', () => {
  const root = parseSvg(inline(HOSTILE));
  const links = elements(root).flatMap((el) => el.attrs.filter(([k]) => /^(xlink:)?href$/i.test(k)).map(([, v]) => v));
  assert.deepEqual(links, ['#p-review']);
  // Nor a ping, which a link sends when it is followed, whatever its case.
  const link = elements(root).find((el) => el.name === 'a' && attr(el, 'href') === '#p-review');
  assert.deepEqual(link.attrs.map(([k]) => k), ['href']);
  const out = inline(HOSTILE);
  for (const gone of ['javascript:', 'JavaScript:', 'evil.example', 'data:', 'other.svg']) {
    assert.ok(!out.includes(gone), `no ${gone}`);
  }
});

test('the sanitiser removes CSS that could load a file, in style or a presentation attribute, and keeps the rest', () => {
  const root = parseSvg(inline(HOSTILE));
  const rects = elements(root).filter((el) => el.name === 'rect' && Number(attr(el, 'y')) === 100);
  assert.deepEqual(
    rects.map((r) => ['fill', 'style', 'cursor', 'mask', 'filter'].map((name) => attr(r, name))),
    [
      [undefined, undefined, undefined, undefined, undefined],
      [undefined, undefined, undefined, undefined, undefined],
      [undefined, undefined, undefined, undefined, undefined],
      [undefined, 'stroke: var(--qm-rule)', undefined, undefined, undefined],
      // image-set() in cursor, and in mask, the mask shorthand.
      [undefined, undefined, undefined, undefined, undefined],
      [undefined, undefined, undefined, undefined, undefined],
      // src() in filter, image() in style.
      [undefined, undefined, undefined, undefined, undefined],
      [undefined, undefined, 'pointer', 'url(#p-arrow)', undefined],
    ],
  );
});

test('the sanitiser drops namespaced attributes and namespace declarations, and keeps the rest', () => {
  const root = parseSvg(inline(HOSTILE));
  const names = new Set(elements(root).flatMap((el) => el.attrs.map(([k]) => k)));
  for (const name of names) assert.ok(!name.startsWith('xmlns') && !name.startsWith('inkscape:'), name);
  const line = elements(root).find((el) => el.name === 'line');
  assert.deepEqual(line.attrs.map(([k]) => k), ['x1', 'y1', 'x2', 'y2', 'class', 'marker-end']);
  assert.equal(attr(root, 'viewBox'), '0 0 400 200');
});

test('the sanitiser keeps role, aria-label, <title> and <desc>, with text only', () => {
  const root = parseSvg(inline(HOSTILE));
  assert.equal(attr(root, 'role'), 'img');
  assert.equal(attr(root, 'aria-label'), 'Two steps, Draft and Review, joined by an arrow');
  const title = elements(root).find((el) => el.name === 'title');
  const desc = elements(root).find((el) => el.name === 'desc');
  assert.equal(text(title), 'A review round');
  assert.deepEqual(desc.children, ['Draft, then Review.']);
});

test('the sanitiser escapes text, so markup in it stays text', () => {
  const out = inline(HOSTILE);
  assert.ok(out.includes('&lt;b&gt;bold&lt;/b&gt; &amp; plain'));
  assert.ok(out.includes("&lt;script&gt;alert('cdata')&lt;/script&gt;"), 'a CDATA section is text');
  const sub = elements(parseSvg(out)).filter((el) => el.name === 'text').map(text);
  assert.ok(sub.includes('<b>bold</b> & plain'));
});

test("the root's style and class are dropped, so a diagram cannot draw itself over the page", () => {
  const root = parseSvg(
    inline(
      '<svg viewBox="0 0 10 10" STYLE="position:fixed;inset:0;z-index:9999" Class="fixed inset-0 z-50">' +
        '<rect class="d-node" style="stroke-width: 2"/></svg>',
    ),
  );
  assert.deepEqual(root.attrs.map(([k]) => k), ['viewBox', 'role']);
  // Inside the SVG, where positioning does not apply, they are kept.
  const rect = elements(root).find((el) => el.name === 'rect');
  assert.deepEqual(rect.attrs, [
    ['class', 'd-node'],
    ['style', 'stroke-width: 2'],
  ]);
});

test('a file with a <style> element is shown as an image, not placed inline', () => {
  const result = sanitizeSvg('<svg><style>.st0 { fill: red }</style><rect class="st0"/></svg>');
  assert.deepEqual(result, {
    ok: false,
    reason: 'it has a <style> element, whose rules would apply to the whole page',
  });
  // Unless it would be dropped anyway, with the element it is in.
  assert.equal(sanitizeSvg('<svg><foreignObject><style>p {}</style></foreignObject></svg>').ok, true);
});

// ---------- the accessible name ----------

test("the SVG gets role=img and the figure's alt text when it has no name of its own", () => {
  const root = parseSvg(inline('<svg viewBox="0 0 10 10"><rect/></svg>', 'p-', { alt: '  The figure alt  ' }));
  assert.equal(attr(root, 'role'), 'img');
  assert.equal(attr(root, 'aria-label'), 'The figure alt');
});

test("the SVG keeps its own role and name over the figure's alt text", () => {
  const own = parseSvg(inline('<svg role="graphics-document" aria-label="Its own"/>', 'p-', { alt: 'Alt' }));
  assert.equal(attr(own, 'role'), 'graphics-document');
  assert.equal(attr(own, 'aria-label'), 'Its own');
  const labelled = parseSvg(inline('<svg aria-labelledby="t"><title id="t">T</title></svg>', 'p-', { alt: 'Alt' }));
  assert.equal(attr(labelled, 'aria-label'), undefined);
  assert.equal(attr(labelled, 'aria-labelledby'), 'p-t');
  // A <title> of its own names it too, as drawing tools write it; an
  // aria-label would take its place.
  const titled = parseSvg(inline('<svg><title>Its title</title><rect/></svg>', 'p-', { alt: 'Alt' }));
  assert.equal(attr(titled, 'aria-label'), undefined);
  assert.equal(text(elements(titled).find((el) => el.name === 'title')), 'Its title');
  // One among several ids is enough, and it may name the element by its own aria-label.
  const some = parseSvg(inline('<svg aria-labelledby="gone n"><g id="n" aria-label="N"/></svg>', 'p-', { alt: 'Alt' }));
  assert.equal(attr(some, 'aria-labelledby'), 'gone p-n');
  assert.equal(attr(some, 'aria-label'), undefined);
});

test("a name that names nothing is dropped, and the SVG takes the figure's alt text", () => {
  const nameless = {
    'an empty aria-label': '<svg aria-label=""><rect/></svg>',
    'a blank aria-label': '<svg ARIA-LABEL=" \t "><rect/></svg>',
    'an aria-labelledby to no id in the file': '<svg aria-labelledby="nowhere"><rect/></svg>',
    'an empty aria-labelledby': '<svg aria-labelledby=" "><rect/></svg>',
    'an aria-labelledby to an element with no text': '<svg aria-labelledby="t"><title id="t"> </title><rect/></svg>',
    'an aria-labelledby to an element that is dropped': '<svg aria-labelledby="m"><metadata id="m">Gone</metadata><rect/></svg>',
    'a blank <title>': '<svg><title>\n  </title><rect/></svg>',
    'a <title> that is not its own': '<svg><g><title>A group</title></g><rect/></svg>',
  };
  for (const [what, markup] of Object.entries(nameless)) {
    const root = parseSvg(inline(markup, 'p-', { alt: 'Alt' }));
    const names = root.attrs.filter(([k]) => /^aria-label(ledby)?$/i.test(k));
    assert.deepEqual(names, [['aria-label', 'Alt']], what);
    assert.equal(attr(root, 'role'), 'img', what);
  }
  // With no alt text either, the attribute that names nothing is still dropped.
  assert.equal(inline('<svg aria-label=" " aria-labelledby="nowhere"/>'), '<svg role="img"/>');
});

test('an SVG that holds a link or a tabindex is not made an image, but still takes the alt text', () => {
  for (const markup of [
    '<svg><a href="#r"><rect id="r"/></a></svg>',
    '<svg><a xlink:href=" #a-heading-on-the-page"><text>Read on</text></a></svg>',
    '<svg><g tabindex="0"><rect/></g></svg>',
    '<svg><rect TABINDEX="-1"/></svg>',
  ]) {
    const root = parseSvg(inline(markup, 'p-', { alt: 'Alt' }));
    assert.equal(attr(root, 'role'), undefined, markup);
    assert.equal(attr(root, 'aria-label'), 'Alt', markup);
  }
  // A link the sanitiser drops, or an <a> with no link, leaves it an image.
  for (const markup of ['<svg><a href="https://example.org/"><rect/></a></svg>', '<svg><a><rect/></a></svg>']) {
    assert.equal(attr(parseSvg(inline(markup)), 'role'), 'img', markup);
  }
  // A role of its own is kept, links or not (fixtures/hostile.svg).
  assert.equal(attr(parseSvg(inline('<svg role="img"><a href="#r"><rect id="r"/></a></svg>')), 'role'), 'img');
});

test('an SVG with no name and no alt text gets role=img alone', () => {
  const root = parseSvg(inline('<svg/>'));
  assert.equal(attr(root, 'role'), 'img');
  assert.equal(attr(root, 'aria-label'), undefined);
});

test('an SVG with a width and height but no viewBox gets the viewBox they imply', () => {
  assert.equal(attr(parseSvg(inline('<svg width="640" height="200px"/>')), 'viewBox'), '0 0 640 200');
  assert.equal(attr(parseSvg(inline('<svg width="100%" height="200"/>')), 'viewBox'), undefined);
  assert.equal(attr(parseSvg(inline('<svg width="9" height="9" viewBox="0 0 1 1"/>')), 'viewBox'), '0 0 1 1');
});

// ---------- the id prefixer (fixtures/references.svg) ----------

test('every id in the diagram takes the prefix', () => {
  const root = parseSvg(inline(REFERENCES, 'one-'));
  assert.deepEqual(idsOf(root), [
    'one-refs-title',
    'one-refs-desc',
    'one-arrow',
    'one-fade',
    'one-fade-again',
    'one-clip',
    'one-mask',
    'one-soften',
    'one-dots',
    'one-curve',
    'one-node',
  ]);
});

test('every kind of reference to an id in the diagram takes the prefix', () => {
  const root = parseSvg(inline(REFERENCES, 'one-'));
  const refs = references(root);
  const kinds = new Set(refs.map(([name]) => name));
  for (const kind of [
    'aria-labelledby',
    'aria-describedby',
    'href',
    'xlink:href',
    'marker-start',
    'marker-mid',
    'marker-end',
    'fill',
    'stroke',
    'clip-path',
    'mask',
    'filter',
    'style',
  ]) {
    assert.ok(kinds.has(kind), `a reference in ${kind}`);
  }
  const ids = new Set(idsOf(root));
  const unresolved = refs.filter(([, target]) => !ids.has(target)).map(([, target]) => target);
  // A link to an id on the page around the diagram is left as it is.
  assert.deepEqual(unresolved, ['a-heading-on-the-page']);
});

test('a percent-encoded reference to an id takes the prefix, as written', () => {
  // A browser decodes a fragment it cannot find as written: #%6eode is #node.
  const out = inline(
    '<svg><g id="node"/><g id="%41"/><use href="#%6eode"/><use xlink:href=" #%6E%6f%64%65"/>' +
      '<rect fill="url(#%6eode)" style="stroke: url(\'#%6eode\')"/><use href="#%41"/><use href="#%zz"/><use href="#%6eothing"/></svg>',
    'p-',
  );
  assert.equal(
    out,
    '<svg role="img"><g id="p-node"/><g id="p-%41"/><use href="#p-%6eode"/><use xlink:href="#p-%6E%6f%64%65"/>' +
      '<rect fill="url(#p-%6eode)" style="stroke: url(\'#p-%6eode\')"/><use href="#p-%41"/><use href="#%zz"/><use href="#%6eothing"/></svg>',
  );
});

test('text that looks like a reference is left as it is', () => {
  const root = parseSvg(inline(REFERENCES, 'one-'));
  const mono = elements(root).find((el) => attr(el, 'class') === 'd-mono');
  assert.equal(text(mono), 'id="arrow" url(#arrow) #arrow');
});

test('two copies of one diagram share no id, and each refers to its own', () => {
  const one = parseSvg(inline(REFERENCES, 'one-'));
  const two = parseSvg(inline(REFERENCES, 'two-'));
  const [oneIds, twoIds] = [new Set(idsOf(one)), new Set(idsOf(two))];
  assert.equal(oneIds.size, 11);
  assert.deepEqual([...oneIds].filter((id) => twoIds.has(id)), []);
  for (const [copy, ids] of [
    [one, oneIds],
    [two, twoIds],
  ]) {
    const inside = references(copy).filter(([, target]) => target !== 'a-heading-on-the-page');
    assert.ok(inside.every(([, target]) => ids.has(target)));
  }
});

test("two diagrams that use the same id each keep their own (the fixture's markers)", () => {
  const a = inline('<svg><marker id="arrow"/><line marker-end="url(#arrow)"/></svg>', 'qm_R_1_-');
  const b = inline('<svg><marker id="arrow"/><line marker-end="url(#arrow)"/></svg>', 'qm_R_2_-');
  assert.equal(a, '<svg role="img"><marker id="qm_R_1_-arrow"/><line marker-end="url(#qm_R_1_-arrow)"/></svg>');
  assert.equal(b, '<svg role="img"><marker id="qm_R_2_-arrow"/><line marker-end="url(#qm_R_2_-arrow)"/></svg>');
});

test('the prefix is letters, digits, - and _ only', () => {
  const { parts } = sanitizeSvg('<svg id="x"/>');
  assert.throws(() => prefixSvg(parts, '"><script>'), /not letters, digits/);
  assert.equal(prefixSvg(parts, ''), '<svg id="x" role="img"/>');
});
