// The shared figure stylesheet (styles/figures.css): every theme imports it,
// and it is the only stylesheet that sets the background, the corners and the
// padding of a figure in dark mode, so that each can be changed in one place.
// The themes' browser tests check what a reader sees.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const repo = new URL('../../../../', import.meta.url);
const SHARED = 'packages/common/styles/figures.css';
const THEMES = ['lecture', 'book', 'manual'];
const VALUES = ['--qe-figure-bg', '--qe-figure-radius', '--qe-figure-padding'];

/** A stylesheet's text, without its comments. */
const css = (path) => readFileSync(new URL(path, repo), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
/** The stylesheets directly under a folder. */
const sheets = (dir) =>
  readdirSync(new URL(dir, repo))
    .filter((name) => name.endsWith('.css'))
    .map((name) => `${dir}${name}`);

for (const theme of THEMES) {
  test(`the ${theme} theme imports the shared figure stylesheet`, () => {
    assert.match(css(`themes/${theme}/styles/app.css`), /@import\s+['"][./]*packages\/common\/styles\/figures\.css['"]/);
  });
}

test('each value is set in the shared stylesheet and in no other', () => {
  const others = [...sheets('packages/common/styles/'), ...THEMES.flatMap((t) => sheets(`themes/${t}/styles/`))].filter(
    (path) => path !== SHARED,
  );
  for (const value of VALUES) {
    const set = new RegExp(`${value}\\s*:`);
    assert.match(css(SHARED), set, `${value} is set in ${SHARED}`);
    for (const path of others) assert.doesNotMatch(css(path), set, `${value} is set in ${path}`);
  }
});
