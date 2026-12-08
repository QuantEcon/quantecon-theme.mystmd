// The theme ships two faces and nothing else, each with its licence, and no
// stylesheet asks another host for anything: styles/fonts.css checked
// against the files in styles/fonts/ and public/fonts/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (path) => readFileSync(join(ROOT, path), 'utf8');

/** The faces, and the licence that has to travel with each. */
const LICENCES = {
  'Atkinson Hyperlegible Next': [
    'public/fonts/OFL-atkinsonhyperlegiblenext.txt',
    'The Atkinson Hyperlegible Next Project Authors',
  ],
  'IBM Plex Mono': ['public/fonts/OFL-ibmplexmono.txt', 'IBM Corp.'],
};

const faces = [...read('styles/fonts.css').matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, body]) => ({
  family: /font-family:\s*['"]([^'"]+)['"]/.exec(body)?.[1],
  src: [...body.matchAll(/url\(([^)]+)\)/g)].map(([, u]) => u.replace(/['"]/g, '')),
}));

/** Build output, dependencies and test output: not part of the theme's source. */
const SKIP = /^(node_modules|build|\.react-router|playwright-report|test-results|\.fixture-build.*)$/;

/** Every file under `dir`, relative to the theme. */
function files(dir) {
  const out = [];
  for (const entry of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (!entry.isDirectory()) out.push(path);
    else if (!SKIP.test(entry.name)) out.push(...files(path));
  }
  return out;
}

test('styles/fonts.css declares Atkinson Hyperlegible Next and IBM Plex Mono, and no other face', () => {
  assert.deepEqual([...new Set(faces.map((f) => f.family))].sort(), Object.keys(LICENCES).sort());
});

test('every face is a woff2 file in styles/fonts/, and every file there is used', () => {
  const used = faces.flatMap((f) => f.src);
  for (const src of used) {
    assert.match(src, /^\.\/fonts\/[\w-]+\.woff2$/, src);
    assert.ok(existsSync(join(ROOT, 'styles', src)), `${src} exists`);
  }
  const shipped = readdirSync(join(ROOT, 'styles/fonts')).map((f) => `./fonts/${f}`);
  assert.deepEqual(shipped.sort(), [...new Set(used)].sort());
});

test('no other font file is in the theme', () => {
  const fonts = files('.').filter((f) => /\.(woff2?|ttf|otf|eot)$/i.test(f));
  assert.deepEqual(
    fonts.filter((f) => !/^[\w-]+\.woff2$/.test(relative('styles/fonts', f))),
    [],
  );
});

test('each face has its SIL Open Font Licence in public/fonts/', () => {
  for (const [family, [path, holder]] of Object.entries(LICENCES)) {
    const text = read(path);
    assert.match(text, /SIL OPEN FONT LICENSE Version 1\.1/, `${path} is the OFL`);
    assert.ok(text.includes(holder), `${path} names ${family}'s copyright holder`);
  }
});

test('only styles/fonts.css declares a face, and no stylesheet names another host', () => {
  for (const path of files('styles').filter((f) => f.endsWith('.css'))) {
    const css = read(path);
    if (path !== join('styles', 'fonts.css')) assert.doesNotMatch(css, /@font-face/, path);
    assert.doesNotMatch(css, /url\(\s*['"]?(https?:)?\/\//, `${path}: url() to another host`);
    assert.doesNotMatch(css, /@import\s+(url\()?\s*['"]?(https?:)?\/\//, `${path}: @import from another host`);
  }
});
