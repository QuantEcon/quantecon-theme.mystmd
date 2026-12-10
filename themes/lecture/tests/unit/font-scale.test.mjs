/**
 * Unit tests for the stored font-size step (app/components/toolbar/fontScale.ts):
 * the inline <head> script that applies it before first paint, the reading of a
 * stored value, and the store the toolbar controls share.
 *
 * The module is plain (erasable) TypeScript and free of React, so Node's
 * built-in type stripping runs it directly under `node --test`. The script and
 * the store see a minimal stand-in for `document` and `localStorage`.
 *
 * Run with: npm run test:unit
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  DEFAULT_FONT_SCALE_STEP,
  FONT_SCALE_SCRIPT,
  FONT_SCALE_STORAGE_KEY,
  FONT_SCALE_STYLE_ID,
  getFontScaleStep,
  setFontScaleStep,
  stepFromStored,
  subscribeFontScale,
} from '../../app/components/toolbar/fontScale.ts';

function fakeDocument() {
  const head = [];
  const doc = {
    head: {
      appendChild(el) {
        head.push(el);
        el.remove = () => head.splice(head.indexOf(el), 1);
        return el;
      },
    },
    getElementById: (id) => head.find((el) => el.id === id) ?? null,
    createElement: (tagName) => ({ tagName, id: '', textContent: '' }),
  };
  return { doc, head };
}

function fakeStorage(entries = {}, { throws = false } = {}) {
  const map = new Map(Object.entries(entries));
  const guard = () => {
    if (throws) throw new Error('SecurityError');
  };
  return {
    map,
    getItem: (k) => (guard(), map.has(k) ? map.get(k) : null),
    setItem: (k, v) => (guard(), map.set(k, String(v))),
    removeItem: (k) => (guard(), map.delete(k)),
  };
}

function runScript(storage) {
  const { doc, head } = fakeDocument();
  new Function('document', 'localStorage', FONT_SCALE_SCRIPT)(doc, storage);
  return head;
}

test('the head script applies a stored step as a :root rule', () => {
  for (const [stored, size] of [
    ['large', '1.1rem'],
    ['small', '0.9rem'],
  ]) {
    const head = runScript(fakeStorage({ [FONT_SCALE_STORAGE_KEY]: stored }));
    assert.equal(head.length, 1);
    assert.equal(head[0].tagName, 'style');
    assert.equal(head[0].id, FONT_SCALE_STYLE_ID);
    assert.equal(head[0].textContent, `:root{font-size:${size}}`);
  }
});

test('the head script leaves the default size for no, or no known, stored value', () => {
  for (const stored of [undefined, 'default', 'huge', '__proto__', 'constructor', '']) {
    const entries = stored === undefined ? {} : { [FONT_SCALE_STORAGE_KEY]: stored };
    assert.deepEqual(runScript(fakeStorage(entries)), [], `stored ${JSON.stringify(stored)}`);
  }
});

test('the head script treats a storage failure as no stored value', () => {
  assert.deepEqual(runScript(fakeStorage({}, { throws: true })), []);
  // `localStorage` itself unreadable, as when the browser blocks site data:
  // reading the global throws.
  const { doc, head } = fakeDocument();
  const scope = {
    get localStorage() {
      throw new Error('SecurityError');
    },
  };
  assert.doesNotThrow(() =>
    new Function('document', 'scope', `with (scope) { ${FONT_SCALE_SCRIPT} }`)(doc, scope)
  );
  assert.deepEqual(head, []);
});

test('stepFromStored names only the non-default steps', () => {
  assert.equal(stepFromStored('small'), 0);
  assert.equal(stepFromStored('large'), 2);
  for (const v of [null, 'default', 'medium', '']) {
    assert.equal(stepFromStored(v), DEFAULT_FONT_SCALE_STEP);
  }
});

test('the store applies, stores and announces a step, and clears it at the default', () => {
  const { doc, head } = fakeDocument();
  const storage = fakeStorage({ [FONT_SCALE_STORAGE_KEY]: 'small' });
  globalThis.document = doc;
  globalThis.localStorage = storage;
  try {
    let calls = 0;
    const unsubscribe = subscribeFontScale(() => calls++);
    assert.equal(getFontScaleStep(), 0, 'read from storage');

    setFontScaleStep(1);
    assert.equal(getFontScaleStep(), 1);
    assert.equal(storage.map.has(FONT_SCALE_STORAGE_KEY), false, 'the default clears it');
    assert.deepEqual(head, [], 'and leaves no rule');

    setFontScaleStep(5);
    assert.equal(getFontScaleStep(), 2, 'clamped to the largest step');
    assert.equal(storage.map.get(FONT_SCALE_STORAGE_KEY), 'large');
    assert.equal(head.length, 1);
    assert.equal(head[0].textContent, ':root{font-size:1.1rem}');

    setFontScaleStep(2);
    assert.equal(calls, 2, 'no announcement for the step already current');

    // Storage failing on write: the step still applies on this page.
    globalThis.localStorage = fakeStorage({}, { throws: true });
    assert.doesNotThrow(() => setFontScaleStep(0));
    assert.equal(getFontScaleStep(), 0);
    assert.equal(head[0].textContent, ':root{font-size:0.9rem}');
    assert.equal(head.length, 1, 'the one <style> is reused');

    unsubscribe();
    setFontScaleStep(1);
    assert.equal(calls, 3);
  } finally {
    delete globalThis.document;
    delete globalThis.localStorage;
  }
});
