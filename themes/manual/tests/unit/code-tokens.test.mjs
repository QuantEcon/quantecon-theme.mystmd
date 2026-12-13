// The syntax colours in styles/blocks.css against CODE_TOKENS in
// tests/block-colours.ts, which the contrast test and tests/e2e/blocks.spec.ts
// read:
//
// - the stylesheet colours exactly the kinds the map lists, each in the
//   map's token, weight and style;
// - the cascade gives each token its own kind's colour. The highlighter
//   flattens its tree: a token's span carries the classes of the kinds
//   around it, ancestors first, each once (react-syntax-highlighter's
//   `[...new Set(classes)]`). Every rule has the same specificity, so the
//   last rule that matches one of the span's classes wins. That must be the
//   rule for the last of its classes the map lists, for each combination
//   the grammars below produce.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { BLOCK_COLOURS, CODE_TOKENS } from '../block-colours.ts';

const styles = new URL('../../styles/', import.meta.url);
const plain = (name) => readFileSync(new URL(name, styles), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** A token rule's selector: one class after the code body's, so every one has the same specificity. */
const TOKEN = /^\.qm-code \.myst-code-body \.hljs-([\w-]+)$/;
/** The rule that first gives every token class the code's own colour and weight. */
const RESET = ".qm-code .myst-code-body [class*='hljs-']";

/** The rules of styles/blocks.css that colour token kinds, in source order. */
const RULES = [...plain('blocks.css').matchAll(/([^{}]+)\{([^}]*)\}/g)].flatMap(([, selector, body]) => {
  const kinds = selector.split(',').map((s) => TOKEN.exec(s.trim())?.[1]);
  if (!kinds.some(Boolean)) return [];
  assert.ok(kinds.every(Boolean), `every selector of a token rule is one kind: ${selector.trim()}`);
  return [
    {
      kinds,
      colour: /(?:^|;)\s*color:\s*var\(--qm-([\w-]+)\)/.exec(body)?.[1],
      weight: Number(/font-weight:\s*(\d+)/.exec(body)?.[1]) || undefined,
      style: /font-style:\s*([\w-]+)/.exec(body)?.[1],
    },
  ];
});

/** What a span with these classes is drawn in, as the cascade decides it. */
function drawn(kinds) {
  let look = { colour: BLOCK_COLOURS.code.text, weight: 400, style: 'normal' };
  for (const rule of RULES) {
    if (!rule.kinds.some((k) => kinds.includes(k))) continue;
    look = { colour: rule.colour ?? look.colour, weight: rule.weight ?? look.weight, style: rule.style ?? look.style };
  }
  return look;
}

/** What it should be: the last listed kind's colour, and the weight and style any listed kind sets. */
function expected(kinds) {
  const listed = kinds.filter((k) => k in CODE_TOKENS);
  const own = listed.at(-1);
  return {
    colour: own ? CODE_TOKENS[own].text : BLOCK_COLOURS.code.text,
    weight: listed.some((k) => CODE_TOKENS[k].weight) ? 500 : 400,
    style: listed.some((k) => CODE_TOKENS[k].style) ? 'italic' : 'normal',
  };
}

test('styles/blocks.css colours exactly the kinds CODE_TOKENS lists, once each', () => {
  const kinds = RULES.flatMap((r) => r.kinds);
  assert.deepEqual([...kinds].sort(), Object.keys(CODE_TOKENS).sort());
  assert.equal(new Set(kinds).size, kinds.length, 'no kind in two rules');
  for (const rule of RULES) assert.ok(rule.colour, `${rule.kinds.join(', ')}: a --qm-* colour`);
});

test('no other rule in styles/ names a token class, so the order of the rules above decides', () => {
  const css = plain('blocks.css');
  assert.ok(css.includes(`${RESET} {`), 'blocks.css gives every token class the code\'s own look first');
  const first = Math.min(...RULES.flatMap((r) => r.kinds).map((k) => css.indexOf(`.hljs-${k}`)));
  assert.ok(css.indexOf(RESET) < first, 'and does so before the first token rule');
  // The reset is what drawn() starts from: the code's colour, weight and style.
  const reset = new RegExp(`${RESET.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? '';
  for (const property of ['color', 'font-weight', 'font-style']) {
    assert.match(reset, new RegExp(`(?:^|;)\\s*${property}:\\s*inherit\\s*(?:;|$)`), `the reset sets ${property}: inherit`);
  }
  // The rule matcher below cannot see a rule inside @media or a nested
  // block, so count instead: `hljs-` appears in blocks.css only in the
  // reset's selector and once for each kind of the token rules, and in no
  // other stylesheet.
  assert.equal(css.match(/hljs-/g).length, 1 + RULES.flatMap((r) => r.kinds).length, 'blocks.css names token classes only in the reset and the token rules');
  for (const name of readdirSync(styles).filter((n) => n.endsWith('.css'))) {
    if (name !== 'blocks.css') assert.doesNotMatch(plain(name), /hljs-/, `styles/${name} names no token class`);
    for (const [, selector] of plain(name).matchAll(/([^{}]+)\{[^}]*\}/g)) {
      for (const s of selector.split(',').map((x) => x.trim())) {
        if (!/hljs-/.test(s) || s === RESET) continue;
        assert.ok(name === 'blocks.css' && TOKEN.test(s), `styles/${name}: ${s}`);
      }
    }
  }
});

for (const [kind, token] of Object.entries(CODE_TOKENS)) {
  const look = { colour: token.text, weight: token.weight ?? 400, style: token.style ?? 'normal' };
  test(`hljs-${kind} is drawn in --qm-${look.colour}, weight ${look.weight}, ${look.style}`, () => {
    assert.deepEqual(drawn([kind]), look);
  });
}

// Flattened class lists the stock grammars give (highlight.js 10.7.3), with
// a token that carries each, and kinds the palette does not colour.
const SPANS = [
  ['function keyword', 'python: def'],
  ['function title', 'python: the name after def'],
  ['function params', 'python: x='],
  ['function params number', 'python: the 1.0 in def f(x=1.0)'],
  ['function params built_in', 'python: the int in def f(x: int)'],
  ['function literal', 'python: the None after ->'],
  ['class keyword', 'python: class'],
  ['class title', 'python: the name after class'],
  ['class params', 'python: the base in class A(B)'],
  ['meta params', 'python: the x= in @decorator(x="a")'],
  ['meta params string', 'python: the "a" in @decorator(x="a")'],
  ['string subst', 'python: an f-string\'s {x}, and the \'k\' in f"{d[\'k\']}"'],
  ['string subst number', 'python: the 1 in f"{y + 1}"'],
  ['string variable', 'bash: the $HOME in "$HOME/x"'],
  ['comment doctag', 'python: TODO: in a comment'],
  ['comment doctag type', 'javascript: the {string} in /** @param {string} s */'],
  ['comment doctag variable', "r: the x in #' @param x"],
  ['comment meta-keyword', "r: the \\code in #' \\code{y}"],
  ['meta meta-keyword', 'xml: the html in <!DOCTYPE html>'],
  ['tag name', 'xml: div'],
  ['tag attr', 'xml: class'],
  ['tag string', 'xml: "a"'],
  ['bullet', 'yaml: -'],
  ['code', 'markdown: `code`'],
  ['emphasis', 'markdown: *em*'],
  ['link', 'markdown: a link\'s URL'],
  ['operator', 'sql: *'],
  ['selector-class', 'css: .a'],
];

for (const [classes, where] of SPANS) {
  test(`hljs-${classes.replaceAll(' ', ' hljs-')} (${where}): its last listed kind's look, or the code's`, () => {
    const kinds = classes.split(' ');
    assert.deepEqual(drawn(kinds), expected(kinds));
  });
}
