// WCAG 2 contrast of every text, link and accent pair the theme draws, in
// both colour modes, computed from the tokens in styles/tokens.css.
//
// Text must reach 4.5:1 (WCAG 1.4.3, AA for body-size text). The accent is
// also drawn as a line (the focus ring, a diagram's flow lines), which must
// reach 3:1 against what it sits on (WCAG 1.4.11).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BLOCK_COLOURS, CODE_TOKENS } from '../block-colours.ts';
import { CALLOUT_COLOURS } from '../callout-colours.ts';
import { CARD_COLOURS } from '../card-colours.ts';
import { DIAGRAM_BACKGROUNDS, DIAGRAM_CLASSES, DIAGRAM_FRAME } from '../diagram-colours.ts';
import { ANSI_COLOURS, ANSI_FRAMES, OUTPUT_COLOURS } from '../output-colours.ts';

const css = readFileSync(new URL('../../styles/tokens.css', import.meta.url), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  '',
);

/** The `--qm-*` declarations of the block whose selector is exactly `selector`. */
function tokens(selector) {
  const blocks = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter(([, sel]) => sel.trim() === selector);
  assert.equal(blocks.length, 1, `one \`${selector}\` block in styles/tokens.css`);
  return Object.fromEntries(
    [...blocks[0][2].matchAll(/(--qm-[\w-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]),
  );
}

const MODES = { light: tokens(':root'), dark: { ...tokens(':root'), ...tokens(':root.dark') } };

function rgb(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  assert.ok(m, `${hex} is a six-digit hex colour`);
  return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255);
}

/** WCAG 2 relative luminance. */
function luminance(hex) {
  const [r, g, b] = rgb(hex).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** `a` seen through `b` laid over it at `opacity`, as a browser composites it. */
function mix(a, b, opacity) {
  const [x, y] = [rgb(a), rgb(b)];
  const channel = (i) =>
    Math.round((x[i] * (1 - opacity) + y[i] * opacity) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${channel(0)}${channel(1)}${channel(2)}`;
}

/** A translucent colour token, `rgb(R G B / A)`, as its hex colour and its opacity. */
function translucent(value) {
  const m = /^rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)$/.exec(value);
  assert.ok(m, `${value} is an rgb() colour with an opacity`);
  const hex = `#${m.slice(1, 4).map((c) => Number(c).toString(16).padStart(2, '0')).join('')}`;
  return { hex, opacity: Number(m[4]) };
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Hue in degrees. */
function hue(hex) {
  const [r, g, b] = rgb(hex);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d === 0) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

// [foreground, background, where the theme draws it]
const TEXT = [
  ['fg', 'bg', 'body text on the page'],
  ['fg', 'surface', 'body text on a surface (tip callout, kbd, table header)'],
  ['fg', 'surface-2', 'diagram node labels on surface-2'],
  ['fg', 'accent-soft', 'body text in a note callout, selected text'],
  ['fg', 'code-bg', 'code on the code background'],
  ['fg', 'caution-soft', 'body text in a rule callout'],
  // The footer's credit: a logotype is exempt from 1.4.3, but the wordmark
  // is drawn in the theme's colour, so it is held to the floor of the words
  // beside it. Under the pointer both are --qm-fg, body text's pair. The
  // mark's bars keep the brand's colours and are not tested: the link's
  // name is text.
  ['muted', 'bg', 'muted text on the page (lede, page date, outline, captions, footer, the credit and its wordmark)'],
  ['muted', 'surface', "muted text on a surface (table header, tip label, a contents group's title row under the pointer)"],
  ['muted', 'surface-2', 'diagram band labels on surface-2'],
  ['muted', 'accent-soft', "a page's native name on the current page's tint"],
  ['accent', 'bg', 'a link on the page'],
  ['accent', 'surface', 'a link on a surface (tip callout)'],
  ['accent', 'accent-soft', 'a link in a note callout'],
  ['accent', 'code-bg', 'a link around inline code'],
  ['accent-strong', 'bg', 'a hovered link, the active outline entry'],
  ['accent-strong', 'surface', 'diagram flow labels on the figure'],
  ['accent-strong', 'surface-2', 'diagram flow labels over a band'],
  ['accent-strong', 'accent-soft', 'the current page in the contents, a note label, a step number'],
  ['caution', 'caution-soft', 'a rule callout title, the "In development" chip (app/components/StatusChip.tsx)'],
];
// Each callout's pill and title on its own background, and a link in its
// body: the tokens tests/e2e/callouts.spec.ts finds on the rendered
// callouts (tests/callout-colours.ts). Kinds that share a pair are tested
// once, and the test's name lists them.
const CALLOUT_TEXT = (() => {
  const pairs = new Map();
  const add = (fg, bg, where) => {
    const key = `${fg} on ${bg}`;
    if (!pairs.has(key)) pairs.set(key, [fg, bg, []]);
    pairs.get(key)[2].push(where);
  };
  for (const [kind, c] of Object.entries(CALLOUT_COLOURS)) {
    if (c.pill) add(c.pill, c.pillBackground ?? c.background, `${kind} pill`);
    add(c.title, c.background, `${kind} title`);
    add('accent', c.background, `${kind} link`);
  }
  return [...pairs.values()].map(([fg, bg, where]) => [fg, bg, `callouts: ${where.join(', ')}`]);
})();
// The procedure and reference blocks' text on what it sits on: the tokens
// tests/e2e/blocks.spec.ts finds on the rendered blocks
// (tests/block-colours.ts). Under a block's tint, both are mixed with it. A
// block quote can also stand inside a callout, on each family's background.
const BLOCK_TEXT = [
  ...Object.entries(BLOCK_COLOURS)
    .filter(([, c]) => c.text)
    .map(([block, c]) => [c.text, c.background, `blocks: ${block}`, c.tint]),
  ...['accent-soft', 'surface', 'caution-soft'].map((bg) => [
    BLOCK_COLOURS.quote.text,
    bg,
    'blocks: a block quote inside a callout',
  ]),
];
// The syntax colours (tests/block-colours.ts), on the code background and
// on an emphasised line, under the accent's tint. Kinds drawn in the same
// colour are tested once, and the test's name lists them.
const CODE_TEXT = (() => {
  const kinds = new Map();
  for (const [kind, { text }] of Object.entries(CODE_TOKENS)) {
    if (!kinds.has(text)) kinds.set(text, []);
    kinds.get(text).push(kind);
  }
  const { background, tint } = BLOCK_COLOURS.emphasisedLine;
  return [...kinds].flatMap(([text, list]) => [
    [text, background, `code: ${list.join(', ')}`],
    [text, background, `code on an emphasised line: ${list.join(', ')}`, tint],
  ]);
})();
// Cards' text on the card: the title, a second name, the rest of the text,
// a step's label and the arrow of a card that opens in a new tab, and a
// header's or footer's on its band: the tokens tests/e2e/cards.spec.ts
// finds on the fixture's cards (tests/card-colours.ts).
const CARD_TEXT = Object.entries(CARD_COLOURS)
  .filter(([, c]) => c.text)
  .map(([part, c]) => [c.text, c.background, `cards: ${part}`]);
// A diagram's text classes on everything a diagram draws them on, and
// its caption on the frame (tests/diagram-colours.ts).
const DIAGRAM_TEXT = [
  ...Object.entries(DIAGRAM_CLASSES)
    .filter(([, c]) => c.role === 'text')
    .flatMap(([cls, c]) => DIAGRAM_BACKGROUNDS.map((bg) => [c.fill, bg, `diagrams: .${cls}`])),
  [DIAGRAM_FRAME.caption, DIAGRAM_FRAME.background, "diagrams: a diagram's caption on its frame"],
];
// Its lines, arrowheads and points, which the reader must see to follow it.
const DIAGRAM_MARKS = Object.entries(DIAGRAM_CLASSES)
  .filter(([, c]) => c.role === 'mark')
  .flatMap(([cls, c]) => DIAGRAM_BACKGROUNDS.map((bg) => [c.stroke ?? c.fill, bg, `diagrams: .${cls}`]));
// A notebook cell's outputs: each kind's text on its frame, and each colour
// a stream or a traceback can mark with ANSI codes on every frame that can
// hold one (tests/output-colours.ts). Colours drawn with the same token are
// tested once, and the test's name lists them.
const ANSI_TOKENS = new Map();
for (const [colour, token] of Object.entries(ANSI_COLOURS)) {
  if (!ANSI_TOKENS.has(token)) ANSI_TOKENS.set(token, []);
  ANSI_TOKENS.get(token).push(colour);
}
const OUTPUT_TEXT = [
  ...Object.entries(OUTPUT_COLOURS)
    .filter(([, c]) => c.text)
    .map(([kind, c]) => [c.text, c.background, `outputs: ${kind}`]),
  ...ANSI_FRAMES.flatMap((frame) =>
    [...ANSI_TOKENS].map(([token, colours]) => [
      token,
      OUTPUT_COLOURS[frame].background,
      `outputs: ANSI ${colours.join(', ')} in a ${frame} output`,
    ]),
  ),
];
// Text on the header's background, `--qm-header-bg`, which lets what
// scrolls under it show through: the page bar's group and title
// (styles/shell.css), drawn as the header's own muted and plain words are.
// The background is tested over the page, and over the text colour, the
// furthest from the page of the theme's colours: whatever scrolls under it,
// what shows through (10% in light mode, 12% in dark, and blurred) brings it
// no closer to the text than that.
const OVERLAY_TEXT = [
  ['muted', 'header-bg', 'the page bar\'s group and the mark before the title, the header\'s "QuantEcon"'],
  ['fg', 'header-bg', "the page bar's title, the header's name and buttons"],
];
const UNDER = ['bg', 'fg'];
const NON_TEXT = [
  ['accent', 'bg', 'the focus ring and diagram flow lines on the page'],
  ['accent', 'surface', 'the focus ring and diagram flow lines on a surface'],
  ['accent', 'surface-2', 'diagram flow lines over a band'],
  ['muted', 'bg', "the rail's and the outline's scrollbar thumb on the page (styles/shell.css)"],
  // Hidden from assistive technology, as the header link's text names the
  // manual, but held to a mark's 3:1 so that it reads.
  ['accent', 'bg', "the header's manual icon on the header (styles/shell.css)"],
];

for (const [mode, t] of Object.entries(MODES)) {
  for (const [list, floor] of [
    [TEXT, 4.5],
    [CALLOUT_TEXT, 4.5],
    [BLOCK_TEXT, 4.5],
    [CODE_TEXT, 4.5],
    [CARD_TEXT, 4.5],
    [DIAGRAM_TEXT, 4.5],
    [OUTPUT_TEXT, 4.5],
    [NON_TEXT, 3],
    [DIAGRAM_MARKS, 3],
  ]) {
    for (const [fg, bg, where, tint] of list) {
      let a = t[`--qm-${fg}`];
      let b = t[`--qm-${bg}`];
      let pair = `--qm-${fg} ${a} on --qm-${bg} ${b}`;
      if (tint) {
        const over = t[`--qm-${tint.colour}`];
        [a, b] = [mix(a, over, tint.opacity), mix(b, over, tint.opacity)];
        pair += `, under --qm-${tint.colour} ${over} at ${tint.opacity * 100}% (${a} on ${b})`;
      }
      const ratio = contrast(a, b);
      test(`${mode}: ${where}: ${pair} is ${ratio.toFixed(2)}:1, at least ${floor}:1`, () => {
        assert.ok(ratio >= floor, `${ratio.toFixed(3)}:1 is under ${floor}:1`);
      });
    }
  }
}

for (const [mode, t] of Object.entries(MODES)) {
  for (const [fg, overlay, where] of OVERLAY_TEXT) {
    const { hex, opacity } = translucent(t[`--qm-${overlay}`]);
    for (const under of UNDER) {
      const a = t[`--qm-${fg}`];
      const b = mix(t[`--qm-${under}`], hex, opacity);
      const ratio = contrast(a, b);
      const pair = `--qm-${fg} ${a} on --qm-${overlay} ${t[`--qm-${overlay}`]} over --qm-${under} (${b})`;
      test(`${mode}: ${where}: ${pair} is ${ratio.toFixed(2)}:1, at least 4.5:1`, () => {
        assert.ok(ratio >= 4.5, `${ratio.toFixed(3)}:1 is under 4.5:1`);
      });
    }
  }
}

test("light mode's accent is QuantEcon's link blue, #0072bc", () => {
  assert.equal(MODES.light['--qm-accent'].toLowerCase(), '#0072bc');
});

test("dark mode's accents are a lighter blue of the same hue", () => {
  const light = MODES.light['--qm-accent'];
  const dark = MODES.dark['--qm-accent'];
  assert.ok(luminance(dark) > luminance(light), `${dark} is lighter than ${light}`);
  for (const name of ['--qm-accent', '--qm-accent-strong', '--qm-accent-soft']) {
    const h = hue(MODES.dark[name]);
    assert.ok(Math.abs(h - hue(light)) < 2, `${name} ${MODES.dark[name]}: hue ${h.toFixed(1)}`);
  }
});

test('dark mode gives every colour token a value of its own', () => {
  const isColour = (v) => /^(#|rgb)/.test(v) || /\brgb\(/.test(v);
  const light = Object.keys(tokens(':root')).filter((k) => isColour(tokens(':root')[k]));
  const dark = Object.keys(tokens(':root.dark')).filter((k) => isColour(tokens(':root.dark')[k]));
  assert.deepEqual(dark.sort(), light.sort());
});
