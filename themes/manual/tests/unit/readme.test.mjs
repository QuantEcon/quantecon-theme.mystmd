// The theme's README.md against the theme it documents:
//
// - every site option and template part declared in template.yml has a row
//   in the README's "Site options" section, and every row there names one;
// - every `--qm-*` custom property in styles/tokens.css has a row in the
//   README's token tables, with its value, or its light and dark values,
//   exactly as the stylesheet declares them, and no other stylesheet under
//   styles/ writes a colour or a font stack of its own;
// - every example of page content in the README is copied from the fixture
//   manual: it occurs verbatim, after trimming, in a file under
//   tests/fixture/, which the e2e tests build and check.
//
// The README's fenced blocks are sorted by their info string:
//   markdown, svg  page content, checked against tests/fixture/
//   yaml, sh       myst.yml settings and shell commands, which are not
//                  fixture pages, so they are not checked
// A block with any other info string, or none, fails, so that a new block
// is sorted into one of the two on purpose.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8').replace(/\r\n/g, '\n');

const README = read('README.md');
const README_LINES = README.split('\n');

const CHECKED = ['markdown', 'svg'];
const SKIPPED = ['yaml', 'sh'];

/**
 * The README's fenced code blocks, as CommonMark reads them: a run of three
 * or more backticks or tildes opens a block, and a run of the same character,
 * at least as long, closes it. `line` is the opening fence's line number.
 */
function fencedBlocks(lines) {
  const blocks = [];
  for (let i = 0; i < lines.length; i++) {
    const open = /^( {0,3})(`{3,}|~{3,})\s*([^\s`]*)/.exec(lines[i]);
    if (!open) continue;
    const [, indent, fence, info] = open;
    const close = new RegExp(`^ {0,3}${fence[0] === '`' ? '`' : '~'}{${fence.length},}\\s*$`);
    const body = [];
    let j = i + 1;
    for (; j < lines.length && !close.test(lines[j]); j++) {
      body.push(lines[j].replace(new RegExp(`^ {0,${indent.length}}`), ''));
    }
    assert.ok(j < lines.length, `README.md:${i + 1}: the fence opened here is never closed`);
    blocks.push({ line: i + 1, info, text: body.join('\n') });
    i = j;
  }
  return blocks;
}

/** Every file under tests/fixture/, as text, leaving out a build (`_build`) and hidden files. */
function fixtureFiles(dir = new URL('tests/fixture/', root)) {
  const entries = readdirSync(dir, { withFileTypes: true }).filter((e) => !/^[._]/.test(e.name));
  return entries.flatMap((entry) =>
    entry.isDirectory()
      ? fixtureFiles(new URL(`${entry.name}/`, dir))
      : [
          {
            path: new URL(entry.name, dir).pathname.slice(root.pathname.length),
            text: readFileSync(new URL(entry.name, dir), 'utf8').replace(/\r\n/g, '\n'),
          },
        ],
  );
}

/** The ids of a top-level list in template.yml (`options:`, `parts:`). */
function templateIds(section) {
  const ids = [];
  let inside = false;
  for (const line of read('template.yml').split('\n')) {
    if (/^[^\s#]/.test(line)) inside = line.startsWith(`${section}:`);
    else if (inside) {
      const id = /^\s*-\s+id:\s*([\w-]+)\s*$/.exec(line);
      if (id) ids.push(id[1]);
    }
  }
  return ids;
}

/** The lines of the README section under `## heading`, up to the next `## `. */
function section(heading) {
  const start = README_LINES.indexOf(`## ${heading}`);
  assert.ok(start >= 0, `README.md has a "## ${heading}" section`);
  const end = README_LINES.findIndex((line, i) => i > start && line.startsWith('## '));
  return README_LINES.slice(start + 1, end < 0 ? undefined : end);
}

/** A table row's cells, without the outer pipes. */
function cells(row) {
  return row
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim());
}

/** The text of a cell that is one code span, else undefined. */
function codeSpan(cell) {
  return /^`([^`]+)`$/.exec(cell)?.[1];
}

/** Table rows whose first cell is one code span, keyed by that span. */
function rowsByName(lines) {
  const rows = new Map();
  for (const line of lines) {
    if (!line.trim().startsWith('|')) continue;
    const row = cells(line);
    const name = codeSpan(row[0]);
    if (name) rows.set(name, row);
  }
  return rows;
}

/** The `--qm-*` declarations of the tokens.css block whose selector is exactly `selector`. */
function tokens(selector) {
  const css = read('styles/tokens.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const blocks = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter(([, sel]) => sel.trim() === selector);
  assert.equal(blocks.length, 1, `one \`${selector}\` block in styles/tokens.css`);
  return Object.fromEntries(
    [...blocks[0][2].matchAll(/(--qm-[\w-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [
      name,
      value.trim().replace(/\s+/g, ' '),
    ]),
  );
}

const BLOCKS = fencedBlocks(README_LINES);
const FIXTURE = fixtureFiles();

test('the README has fenced examples of page content, and the fixture has files', () => {
  assert.ok(BLOCKS.filter((b) => CHECKED.includes(b.info)).length >= 10, 'at least ten markdown or svg blocks');
  assert.ok(FIXTURE.length > 0, 'files under tests/fixture/');
});

for (const block of BLOCKS) {
  const first = block.text.trim().split('\n')[0];
  if (CHECKED.includes(block.info)) {
    test(`README.md:${block.line}: the ${block.info} block "${first.slice(0, 60)}" is in tests/fixture/`, () => {
      const example = block.text.trim();
      assert.ok(example, 'the block is not empty');
      const found = FIXTURE.filter((file) => file.text.includes(example));
      if (found.length) return;
      const near = FIXTURE.filter((file) => file.text.includes(first)).map((file) => file.path);
      assert.fail(
        `README.md:${block.line}: this ${block.info} block is not in any file under tests/fixture/. ` +
          'Copy it from a fixture page as it stands, or change the page and its tests. ' +
          (near.length ? `Its first line is in ${near.join(', ')}.` : 'Its first line is in no fixture file.'),
      );
    });
  } else {
    test(`README.md:${block.line}: the ${block.info || 'unlabelled'} block is a myst.yml setting or a command (yaml, sh), not checked`, () => {
      assert.ok(
        SKIPPED.includes(block.info),
        `README.md:${block.line}: the info string "${block.info}" is neither page content (${CHECKED.join(', ')}) ` +
          `nor a setting or a command (${SKIPPED.join(', ')})`,
      );
    });
  }
}

test('the README has an example of each element the theme draws', () => {
  const examples = BLOCKS.filter((b) => CHECKED.includes(b.info)).map((b) => b.text);
  const all = BLOCKS.map((b) => b.text);
  const has = (list, pattern) => list.some((text) => pattern.test(text));
  for (const [element, pattern] of [
    ['a note', /^:::\{note\}/m],
    ['a tip', /^:::\{tip\}/m],
    ['a rule callout', /^:class: rule$/m],
    ['a warning', /^:::\{warning\}/m],
    ['an important callout', /^:::\{important\}/m],
    ['a see-also callout', /^:::\{seealso\}/m],
    ['a titled admonition', /^:::\{admonition\} \S/m],
    ['a dropdown', /^:class: dropdown$/m],
    ['a step list', /^:class: steps$/m],
    ['a pipe table', /^\| --- \|/m],
    ['a list table', /^```\{list-table\}/m],
    ['a definition list', /^: \S/m],
    ['a code block', /^```\{code-block\}/m],
    ['a key', /\{kbd\}`/],
    ['a block quote', /^> \S/m],
    ['an epigraph', /^:::\{epigraph\}$/m],
    ['a diagram', /^:class: diagram$/m],
    ['an SVG drawn with the d-* classes', /class="d-/],
    ['a page date', /^date: \d{4}-\d{2}-\d{2}$/m],
    ['a start-here grid', /^:class: path$/m],
    ['a card', /^:::\{card\}/m],
    ["a dated section of What's changed", /^\(changes-\d{4}-\d{2}-\d{2}\)=\n## \d{4}-\d{2}-\d{2}$/m],
  ]) {
    assert.ok(has(examples, pattern), `no markdown or svg example of ${element}`);
  }
  assert.ok(has(all, /^\s+noindex: /m), 'no myst.yml example of a section in development (`noindex`)');
});

test("every option and part in template.yml has a row under the README's Site options, and every row there is one", () => {
  const options = templateIds('options');
  const parts = templateIds('parts');
  assert.ok(options.length > 0, 'template.yml declares options');
  assert.ok(parts.length > 0, 'template.yml declares parts');
  const rows = rowsByName(section('Site options'));
  for (const id of [...options, ...parts]) {
    assert.ok(rows.has(id), `template.yml declares \`${id}\`, and the README's Site options have no row for it`);
  }
  for (const name of rows.keys()) {
    assert.ok(
      [...options, ...parts].includes(name),
      `the README's Site options have a row for \`${name}\`, which template.yml does not declare`,
    );
  }
});

test('every --qm-* token in styles/tokens.css has a row in the README, with its values', () => {
  const light = tokens(':root');
  const dark = tokens(':root.dark');
  const names = [...new Set([...Object.keys(light), ...Object.keys(dark)])];
  assert.ok(names.length > 0, 'styles/tokens.css declares tokens');
  const rows = rowsByName(README_LINES);
  for (const name of names) {
    const row = rows.get(name);
    assert.ok(row, `styles/tokens.css declares ${name}, and the README's tables have no row for it`);
    if (name in dark) {
      const [l, d] = row.slice(-2).map(codeSpan);
      assert.equal(l, light[name], `${name}: the README's light value`);
      assert.equal(d, dark[name], `${name}: the README's dark value`);
    } else {
      assert.equal(codeSpan(row.at(-1)), light[name], `${name}: the README's value`);
    }
  }
});

/**
 * A stylesheet's declarations, as `[property, value]` pairs, with comments
 * removed: those of its innermost blocks, so a rule inside `@media` counts
 * and the `@media` itself does not.
 */
function declarations(css) {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return [...plain.matchAll(/\{([^{}]*)\}/g)].flatMap(([, body]) =>
    body
      .split(';')
      .map((part) => /^\s*([\w-]+)\s*:\s*([\s\S]+?)\s*$/.exec(part))
      .filter(Boolean)
      .map(([, property, value]) => [property.toLowerCase(), value.replace(/\s+/g, ' ')]),
  );
}

// The README's "Design tokens": every colour and both font stacks are
// tokens, and no other stylesheet writes a colour or a font stack of its
// own. A colour is written as a hex value or a colour function anywhere,
// or as anything but a `--qm-*` token or a keyword that names no colour in
// a property that takes only a colour. fonts.css names the shipped faces
// in its @font-face rules, which declare them rather than use them.
const HEX = /#[0-9a-f]{3,8}\b/i;
const COLOUR_FN = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)\s*\(/i;
const COLOUR_ONLY = /^(?:color|background-color|border(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?-color|outline-color|text-decoration-color|caret-color|accent-color|fill|stroke|stop-color|flood-color|lighting-color)$/;
const NO_COLOUR = /^(?:var\(--qm-[\w-]+\)|currentcolor|transparent|none|inherit|initial|unset|revert)$/i;

test("no stylesheet but styles/tokens.css writes a colour or a font stack, as the README's Design tokens say", () => {
  const sheets = readdirSync(new URL('styles/', root)).filter((name) => name.endsWith('.css') && name !== 'tokens.css');
  assert.ok(sheets.length > 5, 'the stylesheets under styles/');
  const found = [];
  for (const name of sheets) {
    const css = read(`styles/${name}`).replace(/@font-face\s*\{[^}]*\}/g, '');
    for (const [property, value] of declarations(css)) {
      const at = `styles/${name}: ${property}: ${value}`;
      const bare = value.replace(/\s*!important$/i, '');
      if (HEX.test(value) || COLOUR_FN.test(value)) found.push(`${at} (a colour)`);
      else if (COLOUR_ONLY.test(property) && !NO_COLOUR.test(bare)) found.push(`${at} (a colour)`);
      if (property === 'font-family' && !/^(?:var\(--qm-font-[\w-]+\)|inherit)$/.test(bare)) {
        found.push(`${at} (a font stack)`);
      }
      if (property === 'font' && bare !== 'inherit') found.push(`${at} (a font shorthand)`);
    }
  }
  assert.deepEqual(found, [], 'write it as a --qm-* token in styles/tokens.css, or narrow the README');
});

test('every --qm-* name in the README is a token in styles/tokens.css', () => {
  const declared = [...new Set([...Object.keys(tokens(':root')), ...Object.keys(tokens(':root.dark'))])];
  // `--qm-font-*` names a family of tokens: some token must start with it.
  for (const [name] of README.matchAll(/--qm-[\w-]+\*?/g)) {
    const known = name.endsWith('*')
      ? declared.some((token) => token.startsWith(name.slice(0, -1)))
      : declared.includes(name);
    assert.ok(known, `the README names ${name}, which styles/tokens.css does not declare`);
  }
});
