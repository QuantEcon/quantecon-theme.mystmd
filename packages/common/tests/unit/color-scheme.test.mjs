/**
 * Unit tests for the colour-scheme rules (colorSchemeCore.ts): checking a
 * site's `default_color_scheme`, what a page opens in, the toggle's steps, and
 * the blocking loader's own source, run in `node:vm` against stand-ins for
 * storage, `matchMedia` and <html> in every state, storage blocked included.
 *
 * Run with: npm run test:unit
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';

import {
  DEFAULT_COLOR_SCHEME_LABELS,
  MYST_THEME_KEY,
  colorSchemeLabels,
  colorSchemeLoaderSource,
  completeColorSchemeState,
  invalidColorSchemeMessage,
  nextColorSchemeChoice,
  normaliseColorScheme,
  offersAuto,
  resolveColorScheme,
} from '../../colorSchemeCore.ts';

function collect() {
  const messages = [];
  return { messages, warn: (m) => messages.push(m) };
}

test('normaliseColorScheme: unset or empty gives the fallback, silently', () => {
  const { messages, warn } = collect();
  for (const value of [undefined, null, '', '   ']) {
    assert.equal(normaliseColorScheme(value, 'light', warn), 'light');
    assert.equal(normaliseColorScheme(value, undefined, warn), undefined);
  }
  assert.deepEqual(messages, []);
});

test('normaliseColorScheme: light, dark and system in any case and spacing', () => {
  const { messages, warn } = collect();
  assert.equal(normaliseColorScheme('light', 'dark', warn), 'light');
  assert.equal(normaliseColorScheme(' Dark ', 'light', warn), 'dark');
  assert.equal(normaliseColorScheme('SYSTEM', 'light', warn), 'system');
  assert.deepEqual(messages, []);
});

test("normaliseColorScheme: an invalid value gives the theme's default and warns once", () => {
  const { messages, warn } = collect();
  // The bug this fixes: `ligth` used to become `system`, so a typo for light
  // opened dark on a dark OS, and nothing said so.
  assert.equal(normaliseColorScheme('ligth', 'light', warn), 'light');
  assert.equal(normaliseColorScheme('ligth', 'light', warn), 'light');
  assert.deepEqual(messages, [
    'default_color_scheme "ligth" is not light, dark or system; the site opens in the theme\'s default, light.',
  ]);
  assert.equal(normaliseColorScheme('auto', 'dark', warn), 'dark');
  assert.equal(normaliseColorScheme(true, 'light', warn), 'light');
  assert.equal(messages.length, 3);
  assert.match(messages[1], /"auto" .* default, dark\.$/);
});

test('normaliseColorScheme: with no fallback, the warning names the OS setting', () => {
  const { messages, warn } = collect();
  assert.equal(normaliseColorScheme('nite', undefined, warn), undefined);
  assert.deepEqual(messages, [invalidColorSchemeMessage('nite', undefined)]);
  assert.match(messages[0], /the reader's operating-system setting\.$/);
});

test('normaliseColorScheme: warns on the console by default', (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  assert.equal(normaliseColorScheme('drak', 'light'), 'light');
  assert.equal(warn.mock.callCount(), 1);
  assert.equal(warn.mock.calls[0].arguments[0], invalidColorSchemeMessage('drak', 'light'));
});

test('warning wording avoids the words mystmd hides from `myst build --html`', () => {
  // myst-cli's npm logger demotes stderr lines containing these to debug.
  for (const fallback of ['light', 'dark', undefined]) {
    const m = invalidColorSchemeMessage('x', fallback);
    assert.ok(!m.includes('WARN'));
    for (const hidden of ['deprecated', 'no longer supported', 'do not need', 'please use', 'functionality', 'has been moved']) {
      assert.ok(!m.toLowerCase().includes(hidden), `${m} contains ${hidden}`);
    }
  }
});

test('resolveColorScheme: choice > default > OS', () => {
  // No choice: the default; `system` shows as Auto and follows the OS.
  assert.deepEqual(resolveColorScheme(null, 'light', false), { choice: null, shown: 'light', scheme: 'light' });
  assert.deepEqual(resolveColorScheme(null, 'dark', true), { choice: null, shown: 'dark', scheme: 'dark' });
  assert.deepEqual(resolveColorScheme(null, 'system', true), { choice: null, shown: 'auto', scheme: 'light' });
  assert.deepEqual(resolveColorScheme(null, 'system', false), { choice: null, shown: 'auto', scheme: 'dark' });
  // A choice, light or dark, wins over any default.
  assert.deepEqual(resolveColorScheme('dark', 'light', true), { choice: 'dark', shown: 'dark', scheme: 'dark' });
  assert.deepEqual(resolveColorScheme('light', 'system', false), { choice: 'light', shown: 'light', scheme: 'light' });
  // Anything else stored is no choice, Auto included: Auto is stored as none.
  assert.deepEqual(resolveColorScheme('auto', 'light', false), { choice: null, shown: 'light', scheme: 'light' });
  assert.deepEqual(resolveColorScheme('auto', 'system', false), { choice: null, shown: 'auto', scheme: 'dark' });
  assert.deepEqual(resolveColorScheme('sepia', 'dark', true), { choice: null, shown: 'dark', scheme: 'dark' });
});

test("the choice is stored under upstream's key", () => {
  assert.equal(MYST_THEME_KEY, 'myst:theme');
});

test('completeColorSchemeState: a state the loader set is kept as it is', () => {
  const state = { scheme: 'dark', shown: 'auto' };
  assert.equal(completeColorSchemeState(state, 'light', 'light', true), state);
});

test('completeColorSchemeState: with no scheme class, the rules of resolveColorScheme', () => {
  // The loader blocked: nothing on <html>.
  const none = { scheme: null, shown: null };
  assert.deepEqual(completeColorSchemeState(none, null, 'dark', true), { scheme: 'dark', shown: 'dark' });
  assert.deepEqual(completeColorSchemeState(none, null, 'system', true), { scheme: 'light', shown: 'auto' });
  assert.deepEqual(completeColorSchemeState(none, 'light', 'dark', false), { scheme: 'light', shown: 'light' });
  assert.deepEqual(completeColorSchemeState(none, 'dark', 'system', true), { scheme: 'dark', shown: 'dark' });
});

test('completeColorSchemeState: a scheme class the loader left alone stays', () => {
  // The resolved state where it agrees with the class...
  assert.deepEqual(completeColorSchemeState({ scheme: 'dark', shown: null }, 'dark', 'light', true), {
    scheme: 'dark',
    shown: 'dark',
  });
  assert.deepEqual(completeColorSchemeState({ scheme: 'dark', shown: null }, null, 'system', false), {
    scheme: 'dark',
    shown: 'auto',
  });
  // ...and the class's own scheme where it does not.
  assert.deepEqual(completeColorSchemeState({ scheme: 'dark', shown: null }, null, 'light', true), {
    scheme: 'dark',
    shown: 'dark',
  });
  assert.deepEqual(completeColorSchemeState({ scheme: 'light', shown: null }, null, 'system', false), {
    scheme: 'light',
    shown: 'light',
  });
});

test("colorSchemeLabels: a theme's labels, each falling back to the English one", () => {
  assert.deepEqual(colorSchemeLabels(), DEFAULT_COLOR_SCHEME_LABELS);
  assert.deepEqual(colorSchemeLabels({ dark: 'Thème : sombre' }), {
    ...DEFAULT_COLOR_SCHEME_LABELS,
    dark: 'Thème : sombre',
  });
  // An empty label would leave the button with no name.
  assert.deepEqual(colorSchemeLabels({ light: '', auto: '  ' }), DEFAULT_COLOR_SCHEME_LABELS);
  assert.equal(DEFAULT_COLOR_SCHEME_LABELS.auto, 'Colour scheme: Auto, following the system');
});

test('offersAuto: only where the site default is system', () => {
  // Auto is stored as no value, so with a light or dark default the next page
  // would open in that default rather than follow the OS.
  assert.equal(offersAuto(true, 'system'), true);
  for (const defaultScheme of ['light', 'dark', undefined]) assert.equal(offersAuto(true, defaultScheme), false);
  for (const defaultScheme of ['light', 'dark', 'system', undefined]) assert.equal(offersAuto(false, defaultScheme), false);
});

test('nextColorSchemeChoice: two-way swaps the scheme on screen', () => {
  assert.equal(nextColorSchemeChoice('light', 'light', false), 'dark');
  assert.equal(nextColorSchemeChoice('dark', 'dark', false), 'light');
  assert.equal(nextColorSchemeChoice('auto', 'dark', false), 'light');
  assert.equal(nextColorSchemeChoice('auto', 'light', false), 'dark');
});

test('nextColorSchemeChoice: three-way steps light, dark, Auto', () => {
  assert.equal(nextColorSchemeChoice('light', 'light', true), 'dark');
  assert.equal(nextColorSchemeChoice('dark', 'dark', true), 'auto');
  assert.equal(nextColorSchemeChoice('auto', 'dark', true), 'light');
  assert.equal(nextColorSchemeChoice('auto', 'light', true), 'light');
});

/**
 * Runs the loader's source as the browser would, against a <html> stand-in,
 * and returns what it left there. `storage` is a plain object of stored
 * values, or 'blocked' for storage that throws on any access.
 */
function runLoader(defaultScheme, { storage = {}, prefersLight = true, initialClass = [] } = {}) {
  const classes = new Set(initialClass);
  const attributes = {};
  const queries = [];
  const reads = [];
  const localStorage =
    storage === 'blocked'
      ? {
          getItem() {
            throw new Error('SecurityError');
          },
        }
      : {
          getItem: (k) => {
            reads.push(k);
            return k in storage ? storage[k] : null;
          },
        };
  const sandbox = {
    document: {
      documentElement: {
        classList: { contains: (c) => classes.has(c), add: (c) => classes.add(c) },
        setAttribute: (k, v) => {
          attributes[k] = v;
        },
      },
    },
    window: {
      matchMedia: (q) => {
        queries.push(q);
        return { matches: prefersLight };
      },
    },
  };
  // localStorage is a global in a browser, and blocked storage throws on read.
  if (storage === 'blocked') {
    Object.defineProperty(sandbox, 'localStorage', {
      get() {
        throw new Error('SecurityError');
      },
    });
  } else {
    sandbox.localStorage = localStorage;
  }
  vm.runInNewContext(colorSchemeLoaderSource(defaultScheme), sandbox);
  return { classes: [...classes], scheme: attributes['data-color-scheme'], queries, reads };
}

test('loader: agrees with resolveColorScheme in every state', () => {
  for (const defaultScheme of ['light', 'dark', 'system']) {
    for (const stored of [undefined, 'light', 'dark', 'auto', '', 'sepia']) {
      for (const prefersLight of [true, false]) {
        const storage = stored === undefined ? {} : { 'myst:theme': stored };
        const got = runLoader(defaultScheme, { storage, prefersLight });
        const want = resolveColorScheme(stored ?? null, defaultScheme, prefersLight);
        const label = `${defaultScheme} / ${stored} / OS ${prefersLight ? 'light' : 'dark'}`;
        assert.deepEqual(got.classes, [want.scheme], label);
        assert.equal(got.scheme, want.shown, label);
        assert.deepEqual(got.reads, ['myst:theme'], label);
      }
    }
  }
});

test("loader: a myst:theme from upstream's toggle is the reader's choice, and wins over the default", () => {
  // Stored by the lecture theme's button, say, before the site set a default.
  const got = runLoader('light', { storage: { 'myst:theme': 'dark' }, prefersLight: true });
  assert.deepEqual(got.classes, ['dark']);
  assert.equal(got.scheme, 'dark');
  // Auto is stored as no value, so a stored `auto` is none: the default.
  const auto = runLoader('light', { storage: { 'myst:theme': 'auto' }, prefersLight: false });
  assert.deepEqual(auto.classes, ['light']);
  assert.equal(auto.scheme, 'light');
});

test('loader: with storage blocked, the default (or the OS, for system)', () => {
  assert.deepEqual(runLoader('light', { storage: 'blocked', prefersLight: false }).classes, ['light']);
  assert.deepEqual(runLoader('dark', { storage: 'blocked' }).classes, ['dark']);
  const system = runLoader('system', { storage: 'blocked', prefersLight: false });
  assert.deepEqual(system.classes, ['dark']);
  assert.equal(system.scheme, 'auto');
});

test('loader: asks the OS only when the state is Auto', () => {
  assert.deepEqual(runLoader('light').queries, []);
  assert.deepEqual(runLoader('system').queries, ['(prefers-color-scheme: light)']);
  assert.deepEqual(runLoader('system', { storage: { 'myst:theme': 'dark' } }).queries, []);
  assert.deepEqual(runLoader('light', { storage: { 'myst:theme': 'auto' } }).queries, []);
});

test('loader: leaves <html> alone when a scheme class is already there', () => {
  const got = runLoader('light', { initialClass: ['dark'] });
  assert.deepEqual(got.classes, ['dark']);
  assert.equal(got.scheme, undefined);
});

test('loader: plain ES5, so it runs in any browser that paints the page', () => {
  for (const defaultScheme of ['light', 'dark', 'system']) {
    const source = colorSchemeLoaderSource(defaultScheme);
    for (const token of ['=>', 'let ', 'const ', '`', '?.', '??']) {
      assert.ok(!source.includes(token), `${defaultScheme}: ${token}`);
    }
    assert.doesNotThrow(() => new vm.Script(source));
  }
});
