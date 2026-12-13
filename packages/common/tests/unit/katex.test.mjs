/**
 * The wiring behind the shared KaTeX module (katex.ts). A theme imports it
 * only for its side effect, so the production build keeps it, and the KaTeX
 * stylesheet with it, only while this package's package.json lists it under
 * `sideEffects`. Nothing at run time notices if it goes: the maths still
 * renders, unstyled. These pin the list, the module, and who declares and
 * imports what. themes/lecture/tests/visual/katex-delivery.ts checks the
 * built result.
 *
 * Run with: npm run test:unit
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const repo = path.resolve(pkgDir, '..', '..');
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const pkg = readJson(path.join(pkgDir, 'package.json'));

test('sideEffects is a list that names katex.ts', () => {
  assert.ok(
    Array.isArray(pkg.sideEffects),
    `sideEffects is ${JSON.stringify(pkg.sideEffects)}: with false, the build drops the KaTeX import`,
  );
  assert.ok(pkg.sideEffects.includes('./katex.ts'), 'sideEffects does not list ./katex.ts');
});

test('every sideEffects entry that is a path names a file that exists', () => {
  const paths = pkg.sideEffects.filter((entry) => !/[*?[\]{}]/.test(entry));
  assert.ok(paths.length > 0);
  for (const entry of paths) {
    assert.ok(fs.existsSync(path.join(pkgDir, entry)), `sideEffects names ${entry}, which does not exist`);
  }
});

test('katex.ts imports the KaTeX stylesheet', () => {
  const source = fs.readFileSync(path.join(pkgDir, 'katex.ts'), 'utf8');
  assert.match(source, /^import\s+['"]katex\/dist\/katex\.min\.css['"];?\s*$/m);
});

test('katex is a dependency of this package and of no theme', () => {
  assert.ok(pkg.dependencies?.katex, 'katex is not in dependencies');
  const fields = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'];
  const themes = fs.readdirSync(path.join(repo, 'themes'));
  assert.ok(themes.length > 0);
  for (const theme of themes) {
    const manifest = path.join(repo, 'themes', theme, 'package.json');
    if (!fs.existsSync(manifest)) continue;
    const declared = readJson(manifest);
    for (const field of fields) {
      assert.equal(declared[field]?.katex, undefined, `themes/${theme} declares katex in ${field}`);
    }
  }
});

const KATEX_IMPORT = /^import\s+['"]@quantecon\/theme-common\/katex['"];?\s*$/m;

test('the lecture and book themes import the module in app/links.ts', () => {
  for (const theme of ['lecture', 'book']) {
    const source = fs.readFileSync(path.join(repo, 'themes', theme, 'app', 'links.ts'), 'utf8');
    assert.match(source, KATEX_IMPORT, `themes/${theme}`);
  }
});

test('the manual theme, which has no links module, imports it in app/root.tsx after its own faces', () => {
  const source = fs.readFileSync(path.join(repo, 'themes', 'manual', 'app', 'root.tsx'), 'utf8');
  const katex = source.search(KATEX_IMPORT);
  const faces = source.search(/^import\s+['"]\.\.\/styles\/fonts\.css['"];?\s*$/m);
  assert.ok(katex >= 0, 'themes/manual/app/root.tsx does not import @quantecon/theme-common/katex');
  assert.ok(faces >= 0 && faces < katex, 'the KaTeX import comes after ../styles/fonts.css');
});
