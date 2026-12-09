/**
 * Unit tests for the renderer's output-directory check (rendererOutput.ts).
 *
 * renderer.ts empties BUILD_DIRECTORY before writing the site into it, so the
 * check must refuse anything that is not a build output -- the filesystem
 * root, the home directory, the working directory and their ancestors, and
 * any part of the theme bundle the renderer runs from -- with symlinks
 * resolved, and accept the `_build/html` mystmd passes.
 *
 * Plain (erasable) TypeScript, run directly under `node --test` with type
 * stripping, like the other unit tests.
 *
 * themes/lecture and themes/book each have their own rendererOutput.ts and a
 * copy of this file; keep both pairs identical.
 *
 * Run with: npm run test:unit
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { clearableOutputDirectory, containsOrIs } from '../../rendererOutput.ts';

// Lexical cases: none of these paths exist, so symlink resolution leaves them
// as they are and the checks are about their shape alone.
const cwd = path.resolve('/work/lectures/_build/templates/site/myst/quantecon-theme');
const home = path.resolve('/nonexistent-home/reader');
const keep = [cwd]; // mystmd runs the renderer from the theme bundle's root
const opts = { cwd, home, keep };

test('accepts the _build/html directory mystmd passes', () => {
  const out = path.resolve('/work/lectures/_build/html');
  assert.equal(clearableOutputDirectory(out, opts), out);
});

test('resolves a relative directory against the working directory', () => {
  const elsewhere = { cwd: path.resolve('/work/lectures'), home, keep };
  assert.equal(
    clearableOutputDirectory('_build/html', elsewhere),
    path.resolve('/work/lectures/_build/html'),
  );
});

test('refuses an unset or blank BUILD_DIRECTORY', () => {
  assert.throws(() => clearableOutputDirectory(undefined, opts), /not set/);
  assert.throws(() => clearableOutputDirectory('', opts), /not set/);
  assert.throws(() => clearableOutputDirectory('   ', opts), /not set/);
});

test('refuses the filesystem root', () => {
  assert.throws(() => clearableOutputDirectory(path.parse(cwd).root, opts), /Refusing/);
});

test('refuses the home directory and its ancestors', () => {
  assert.throws(() => clearableOutputDirectory(home, opts), /Refusing/);
  assert.throws(() => clearableOutputDirectory(path.dirname(home), opts), /Refusing/);
});

test('refuses the working directory and its ancestors', () => {
  assert.throws(() => clearableOutputDirectory('.', opts), /Refusing/);
  // The project itself, which holds the theme under _build/templates.
  assert.throws(() => clearableOutputDirectory('/work/lectures', opts), /Refusing/);
});

test('refuses any part of the theme bundle, from above or inside', () => {
  const elsewhere = { cwd: path.resolve('/elsewhere'), home, keep };
  assert.throws(() => clearableOutputDirectory(cwd, elsewhere), /Refusing/);
  assert.throws(() => clearableOutputDirectory(path.dirname(cwd), elsewhere), /Refusing/);
  // Inside the bundle: emptying these would delete the renderer or the server.
  assert.throws(() => clearableOutputDirectory('renderer/server', opts), /Refusing/);
  assert.throws(() => clearableOutputDirectory(path.join(cwd, 'server'), elsewhere), /Refusing/);
});

test('accepts a sibling whose name only starts like a protected one', () => {
  // `/nonexistent-home/reader-site` shares a prefix with the home directory
  // but is not inside it.
  const out = path.resolve('/nonexistent-home/reader-site/html');
  assert.equal(clearableOutputDirectory(out, opts), out);
});

// Names that begin with two dots, such as `..manual`, are ordinary names: only
// `..` itself, or `..` followed by a separator, is a step up to the parent.
const elsewhereCwd = path.resolve('/elsewhere');

test('accepts a sibling of the bundle, including one whose name begins with two dots', () => {
  // Between siblings the relative path is `../<name>`, in both directions.
  for (const [bundle, sibling] of [
    ['/work/lectures/theme', '/work/lectures/html'],
    ['/work/lectures/..manual', '/work/lectures/html'],
    ['/work/lectures/theme', '/work/lectures/..html'],
  ]) {
    const o = { cwd: elsewhereCwd, home, keep: [path.resolve(bundle)] };
    const out = path.resolve(sibling);
    assert.equal(clearableOutputDirectory(out, o), out);
  }
});

test('accepts an output directly inside the working directory, its true parent', () => {
  // From the output directory, the working directory is exactly `..`.
  const o = { cwd: path.resolve('/work/lectures'), home, keep: [cwd] };
  for (const name of ['html', '..html']) {
    const out = path.resolve('/work/lectures', name);
    assert.equal(clearableOutputDirectory(name, o), out);
  }
});

test('refuses the parent of a bundle named ..manual', () => {
  const o = { cwd: elsewhereCwd, home, keep: [path.resolve('/work/lectures/..manual')] };
  assert.throws(
    () => clearableOutputDirectory(path.resolve('/work/lectures'), o),
    /Refusing.*overlaps .*\.\.manual/,
  );
});

test('refuses an output named ..manual inside the bundle', () => {
  const o = { cwd: elsewhereCwd, home, keep: [path.resolve('/work/lectures')] };
  assert.throws(
    () => clearableOutputDirectory(path.resolve('/work/lectures/..manual'), o),
    /Refusing.*overlaps .*lectures\. /,
  );
});

test('refuses the parent of a home directory named ..reader', () => {
  const o = { cwd: elsewhereCwd, home: path.resolve('/work/users/..reader'), keep: [] };
  assert.throws(
    () => clearableOutputDirectory(path.resolve('/work/users'), o),
    /Refusing.*overlaps .*\.\.reader/,
  );
});

test('refuses the parent of a working directory named ..manual', () => {
  const o = { cwd: path.resolve('/work/lectures/..manual'), home, keep: [] };
  assert.throws(
    () => clearableOutputDirectory(path.resolve('/work/lectures'), o),
    /Refusing.*overlaps .*\.\.manual/,
  );
});

// The same with `..something` at several depths, on either side of the check.
for (const [out, bundle] of [
  ['/work', '/work/..something'],
  ['/work/a/b', '/work/a/b/..something/theme'],
  ['/work', '/work/..something/..something/theme'],
  ['/work/..something', '/work/..something/..something/theme'],
]) {
  test(`refuses ${out} above a bundle at ${bundle}`, () => {
    const o = { cwd: elsewhereCwd, home, keep: [path.resolve(bundle)] };
    assert.throws(() => clearableOutputDirectory(path.resolve(out), o), /Refusing/);
  });
}
for (const [bundle, out] of [
  ['/work/a', '/work/a/..something'],
  ['/work/a', '/work/a/..something/html'],
  ['/work/..something', '/work/..something/..something/html'],
]) {
  test(`refuses ${out} inside a bundle at ${bundle}`, () => {
    const o = { cwd: elsewhereCwd, home, keep: [path.resolve(bundle)] };
    assert.throws(() => clearableOutputDirectory(path.resolve(out), o), /Refusing/);
  });
}

// The containment rule with Windows paths, whatever the platform running the
// tests: path.win32 separates with backslashes, so a check that hard-codes
// `../` would take every Windows climb for a child.
const win = path.win32;

test('Windows: a child whose name begins with two dots is inside its parent', () => {
  assert.equal(containsOrIs('C:\\work\\lectures', 'C:\\work\\lectures\\..manual', win), true);
  assert.equal(containsOrIs('C:\\work\\lectures', 'C:\\work\\lectures\\..manual\\theme', win), true);
});

test('Windows: a true parent is outside', () => {
  // The relative path is exactly `..`.
  assert.equal(containsOrIs('C:\\work\\lectures\\html', 'C:\\work\\lectures', win), false);
});

test('Windows: a sibling is outside, whatever its name', () => {
  // `..\html` and `..\..html`.
  assert.equal(containsOrIs('C:\\work\\lectures\\theme', 'C:\\work\\lectures\\html', win), false);
  assert.equal(containsOrIs('C:\\work\\lectures\\theme', 'C:\\work\\lectures\\..html', win), false);
});

test('Windows: a climb out and back down is outside', () => {
  // `..\x` and `..\..\elsewhere\x`.
  assert.equal(containsOrIs('C:\\work\\lectures', 'C:\\work\\x', win), false);
  assert.equal(containsOrIs('C:\\work\\lectures\\html', 'C:\\work\\elsewhere\\x', win), false);
});

test('Windows: another drive is outside', () => {
  // path.win32.relative gives the absolute `D:\work` between drives.
  assert.equal(containsOrIs('C:\\work', 'D:\\work', win), false);
});

// Symlink cases, on a real temporary tree.
function tree() {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'renderer-output-')));
  const real = {
    base,
    home: path.join(base, 'users', 'reader'),
    project: path.join(base, 'project'),
    bundle: path.join(base, 'project', '_build', 'templates', 'theme'),
  };
  for (const dir of [real.home, path.join(real.bundle, 'renderer', 'server')]) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return real;
}

test('sees through a symlinked ancestor to a protected directory', () => {
  const t = tree();
  try {
    const opts = { cwd: t.bundle, home: t.home, keep: [t.bundle] };
    // `alias` -> `<base>/users`, so `alias/reader` is the home directory.
    const alias = path.join(t.base, 'alias');
    fs.symlinkSync(path.join(t.base, 'users'), alias);
    assert.throws(() => clearableOutputDirectory(path.join(alias, 'reader'), opts), /Refusing/);
    // And a link straight at the renderer's own server directory.
    const link = path.join(t.base, 'out-link');
    fs.symlinkSync(path.join(t.bundle, 'renderer', 'server'), link);
    assert.throws(() => clearableOutputDirectory(link, opts), /Refusing/);
  } finally {
    fs.rmSync(t.base, { recursive: true, force: true });
  }
});

test('resolves a not-yet-existing output through its symlinked parent', () => {
  const t = tree();
  try {
    const opts = { cwd: t.bundle, home: t.home, keep: [t.bundle] };
    const alias = path.join(t.base, 'project-link');
    fs.symlinkSync(t.project, alias);
    assert.equal(
      clearableOutputDirectory(path.join(alias, '_build', 'html'), opts),
      path.join(t.project, '_build', 'html'),
    );
  } finally {
    fs.rmSync(t.base, { recursive: true, force: true });
  }
});
