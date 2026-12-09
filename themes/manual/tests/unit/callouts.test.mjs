/**
 * How each admonition is drawn as a callout (app/callouts.ts). Requires
 * Node 22.18+ or 23.6+ (type stripping).
 *
 * The nodes are as mystmd 1.15 writes them: a named kind (`{note}`) has
 * `kind` and always an `admonitionTitle` first, its default name ("Note",
 * "See Also") when the author gives none; `{admonition}` has no `kind`, its
 * `:class:` as `class`, and no title child when it has no title.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CALLOUT_KINDS, calloutOf } from '../../app/callouts.ts';

const text = (value) => ({ type: 'text', value });
const title = (...children) => ({ type: 'admonitionTitle', children });
const para = (value) => ({ type: 'paragraph', children: [text(value)] });
const admonition = (fields, ...children) => ({ type: 'admonition', ...fields, children });

/** What the title row shows: the pill's text and the title's text. */
const row = (c) => [c.pill, c.title?.map((n) => n.value ?? n.type).join('')];

test("an untitled note shows its pill alone, and so does a note titled with its kind's name", () => {
  for (const name of ['Note', 'note', ' NOTE ', 'Note\u00a0']) {
    const c = calloutOf(admonition({ kind: 'note' }, title(text(name)), para('Body')));
    assert.deepEqual([c.kind, c.family, ...row(c)], ['note', 'accent', 'Note', undefined]);
    assert.deepEqual(c.body, [para('Body')]);
  }
});

test('a titled note shows its pill and its title', () => {
  const c = calloutOf(admonition({ kind: 'note' }, title(text('No sync '), { type: 'emphasis' }), para('Body')));
  assert.deepEqual(row(c), ['Note', 'No sync emphasis']);
});

test("see also's default title, \"See Also\", is its pill's name", () => {
  const c = calloutOf(admonition({ kind: 'seealso' }, title(text('See Also')), para('Body')));
  assert.deepEqual([c.kind, c.family, ...row(c)], ['seealso', 'neutral', 'See also', undefined]);
  assert.deepEqual(row(calloutOf(admonition({ kind: 'seealso' }, title(text('see  also')), para('Body')))), [
    'See also',
    undefined,
  ]);
});

test("a title that adds digits or punctuation to the kind's name is shown", () => {
  for (const [fields, name, pill] of [
    [{ class: 'rule' }, 'Rule 1', 'Rule'],
    [{ class: 'rule' }, 'Rule #4', 'Rule'],
    [{ kind: 'tip' }, 'Tip 2', 'Tip'],
    [{ kind: 'note' }, 'Note 3', 'Note'],
    [{ kind: 'warning' }, 'Warning!', 'Warning'],
    [{ kind: 'seealso' }, 'See also:', 'See also'],
  ]) {
    assert.deepEqual(row(calloutOf(admonition(fields, title(text(name)), para('Body')))), [pill, name]);
  }
});

test('a title of digits or symbols alone is shown', () => {
  assert.deepEqual(row(calloutOf(admonition({ kind: 'tip' }, title(text('1.')), para('Body')))), ['Tip', '1.']);
  const plain = calloutOf(admonition({}, title(text('42')), para('Body')));
  assert.deepEqual(row(plain), [undefined, '42']);
});

test('a plain titled admonition shows its title alone, in the neutral family', () => {
  const c = calloutOf(admonition({}, title(text('Where to ask')), para('Body')));
  assert.deepEqual([c.kind, c.family, ...row(c)], ['admonition', 'neutral', undefined, 'Where to ask']);
  // Its title is shown even when it reads like a kind's name.
  assert.deepEqual(row(calloutOf(admonition({}, title(text('Note')), para('Body')))), [undefined, 'Note']);
});

test('a plain admonition with no title has no title row', () => {
  const c = calloutOf(admonition({}, para('Body')));
  assert.deepEqual(row(c), [undefined, undefined]);
  assert.deepEqual(c.body, [para('Body')]);
});

test("an admonition with a kind as its class takes that kind's pill and family, and keeps its title", () => {
  for (const [cls, kind, family, pill] of [
    ['tip', 'tip', 'neutral', 'Tip'],
    ['warning', 'warning', 'caution', 'Warning'],
    ['important', 'important', 'accent', 'Important'],
    ['Tip', 'tip', 'neutral', 'Tip'],
  ]) {
    const c = calloutOf(admonition({ class: cls }, title(text('Guidance')), para('Body')));
    assert.deepEqual([c.kind, c.family, ...row(c)], [kind, family, pill, 'Guidance']);
    assert.deepEqual(c.classes, []);
  }
  // Untitled: the pill alone.
  assert.deepEqual(row(calloutOf(admonition({ class: 'tip' }, para('Body')))), ['Tip', undefined]);
});

test('`:class: rule` makes a rule, on a plain admonition or a named kind', () => {
  const rule = calloutOf(admonition({ class: 'rule' }, title(text('Review by hand')), para('Body')));
  assert.deepEqual([rule.kind, rule.family, ...row(rule)], ['rule', 'caution', 'Rule', 'Review by hand']);
  assert.equal(calloutOf(admonition({ kind: 'note', class: 'rule' }, title(text('Note')))).kind, 'rule');
  assert.deepEqual(row(calloutOf(admonition({ class: 'rule' }, title(text('Rule')), para('Body')))), [
    'Rule',
    undefined,
  ]);
});

test("a named kind with `:class: rule` and no title of its own shows the pill alone, not mystmd's default name", () => {
  // mystmd's default title is the directive's name: "Warning", "Note", "See Also".
  for (const [kind, name] of [
    ['warning', 'Warning'],
    ['note', 'Note'],
    ['seealso', 'See Also'],
  ]) {
    const c = calloutOf(admonition({ kind, class: 'rule' }, title(text(name)), para('Body')));
    assert.deepEqual([c.kind, c.family, ...row(c)], ['rule', 'caution', 'Rule', undefined]);
  }
  // The author's own title is shown.
  const titled = calloutOf(admonition({ kind: 'warning', class: 'rule' }, title(text('Never merge')), para('Body')));
  assert.deepEqual(row(titled), ['Rule', 'Never merge']);
  // On a plain admonition, a title that names a kind is the author's own.
  assert.deepEqual(row(calloutOf(admonition({ class: 'rule' }, title(text('Warning')), para('Body')))), [
    'Rule',
    'Warning',
  ]);
});

test("a named kind's directive wins over a kind in its class", () => {
  assert.equal(calloutOf(admonition({ kind: 'note', class: 'warning' }, title(text('Note')))).kind, 'note');
});

test('every kind has its pill and family; the stock kinds the manual does not name are mapped', () => {
  const families = Object.fromEntries(Object.entries(CALLOUT_KINDS).map(([k, v]) => [k, [v.label, v.family]]));
  assert.deepEqual(families, {
    note: ['Note', 'accent'],
    important: ['Important', 'accent'],
    tip: ['Tip', 'neutral'],
    seealso: ['See also', 'neutral'],
    hint: ['Hint', 'neutral'],
    rule: ['Rule', 'caution'],
    warning: ['Warning', 'caution'],
    caution: ['Caution', 'caution'],
    attention: ['Attention', 'caution'],
    danger: ['Danger', 'caution'],
    error: ['Error', 'caution'],
  });
  for (const kind of Object.keys(CALLOUT_KINDS).filter((k) => k !== 'rule')) {
    const name = CALLOUT_KINDS[kind].label;
    const c = calloutOf(admonition({ kind }, title(text(name)), para('Body')));
    assert.deepEqual([c.kind, ...row(c)], [kind, name, undefined]);
  }
});

test('an unknown kind is drawn as a plain admonition', () => {
  const c = calloutOf(admonition({ kind: 'aside' }, title(text('Aside')), para('Body')));
  assert.deepEqual([c.kind, c.family, ...row(c)], ['admonition', 'neutral', undefined, 'Aside']);
});

test('`:class: dropdown` and `:open:`', () => {
  const closed = calloutOf(admonition({ kind: 'note', class: 'dropdown' }, title(text('When'))));
  assert.deepEqual([closed.dropdown, closed.open, closed.classes], [true, false, []]);
  const open = calloutOf(admonition({ kind: 'note', class: 'dropdown', open: true }, title(text('When'))));
  assert.deepEqual([open.dropdown, open.open], [true, true]);
  assert.equal(calloutOf(admonition({ kind: 'note' }, title(text('Note')))).dropdown, false);
});

test('an untitled plain dropdown has a title row of its own, "Details", to open it by', () => {
  const c = calloutOf(admonition({ class: 'dropdown' }, para('Body')));
  assert.deepEqual([c.kind, c.dropdown, ...row(c)], ['admonition', true, undefined, 'Details']);
  assert.deepEqual(c.body, [para('Body')]);
  // A titled one keeps its title; one that is not a dropdown still has no row.
  assert.deepEqual(row(calloutOf(admonition({ class: 'dropdown' }, title(text('More')), para('Body')))), [
    undefined,
    'More',
  ]);
  assert.deepEqual(row(calloutOf(admonition({}, para('Body')))), [undefined, undefined]);
  // A kind's dropdown opens from its pill.
  assert.deepEqual(row(calloutOf(admonition({ class: 'tip dropdown' }, para('Body')))), ['Tip', undefined]);
});

test("a label is the callout's id", () => {
  const node = admonition(
    { kind: 'note', label: 'my-note', identifier: 'my-note', html_id: 'my-note' },
    title(text('Note')),
  );
  assert.equal(calloutOf(node).id, 'my-note');
  assert.equal(calloutOf(admonition({ kind: 'note' }, title(text('Note')))).id, undefined);
});

test("the author's other classes are kept, and the ones that name a kind or a dropdown are not", () => {
  const c = calloutOf(admonition({ class: 'tip wide dropdown  Wide' }, title(text('Hi'))));
  assert.deepEqual([c.kind, c.classes], ['tip', ['wide', 'Wide']]);
});
