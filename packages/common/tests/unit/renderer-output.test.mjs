/**
 * Unit tests for the shared renderer's output-directory check
 * (rendererOutput.ts), which the manual theme's renderer uses.
 *
 * The renderer empties BUILD_DIRECTORY before writing the site into it, so
 * the check must refuse the filesystem root, the home directory, the working
 * directory, their ancestors and any part of the theme bundle, and accept
 * the `_build/html` mystmd passes. These cases are lexical: none of the
 * paths exist, so they are compared as written.
 *
 * Run with: npm run test:unit -w packages/common
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import path from 'node:path';

import { clearableOutputDirectory } from '../../rendererOutput.ts';

const home = path.resolve('/nonexistent-home/reader');

test('accepts the _build/html directory mystmd passes', () => {
  const cwd = path.resolve('/work/site/_build/templates/site/myst/theme');
  const out = path.resolve('/work/site/_build/html');
  assert.equal(clearableOutputDirectory(out, { cwd, home, keep: [cwd] }), out);
});

test('refuses the working directory and its ancestors', () => {
  const cwd = path.resolve('/work/site/_build/templates/site/myst/theme');
  const opts = { cwd, home, keep: [cwd] };
  assert.throws(() => clearableOutputDirectory('.', opts), /Refusing/);
  assert.throws(() => clearableOutputDirectory(path.resolve('/work/site'), opts), /Refusing/);
});

test('a child whose name starts with two dots is inside its parent, not above it', () => {
  // path.relative('/work/site', '/work/site/..manual') is '..manual', which
  // is a child, not a step up: the parent must still be refused.
  const cwd = path.resolve('/work/site/..manual');
  const opts = { cwd, home, keep: [path.join(cwd, 'theme')] };
  assert.throws(() => clearableOutputDirectory(path.resolve('/work/site'), opts), /Refusing/);
  assert.throws(() => clearableOutputDirectory(path.resolve('/work'), opts), /Refusing/);
  // A sibling named the same way is still accepted.
  const out = path.resolve('/work/site/..html');
  assert.equal(clearableOutputDirectory(out, opts), out);
});

test('refuses a directory inside the bundle, or one that holds it', () => {
  const cwd = path.resolve('/work/site');
  const bundle = path.resolve('/work/site/_build/templates/theme');
  const opts = { cwd, home, keep: [bundle] };
  assert.throws(() => clearableOutputDirectory(path.join(bundle, 'renderer'), opts), /Refusing/);
  assert.throws(() => clearableOutputDirectory(path.resolve('/work/site/_build'), opts), /Refusing/);
});
