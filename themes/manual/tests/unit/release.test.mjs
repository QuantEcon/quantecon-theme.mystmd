// The release workflows' tag patterns, and the settings of
// .github/workflows/release-manual.yml.
//
// Three workflows publish three tag series: release.yml the lecture theme's
// `vX.Y.Z`, release-book.yml the book theme's `book-vX.Y.Z` and
// release-manual.yml the manual theme's `manual-vX.Y.Z`. GitHub starts a
// workflow for a pushed tag when one of its `on.push.tags` patterns matches
// the whole tag name, so a tag of one series must match only its own
// workflow's patterns, or one tag would publish two themes.
//
// tests/release-dry-run.sh runs the workflow's own steps; this file checks
// what can be read from the workflow files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
// The YAML parser @quantecon/theme-common depends on.
import { parse } from 'yaml';

const REPO = fileURLToPath(new URL('../../../../', import.meta.url));
const read = (path) => readFileSync(join(REPO, path), 'utf8');
const workflow = (name) => parse(read(`.github/workflows/${name}`));

/**
 * A tag filter pattern as a RegExp, with GitHub's filter pattern rules:
 * `*` is any run of characters other than `/`, `**` any run at all, `?` makes
 * the character before it optional, `+` repeats it, `[…]` is one character
 * from a set or range, and `\` escapes the next character. The pattern must
 * match the whole name.
 */
function filterPattern(pattern) {
  let source = '';
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (c === '\\' && i + 1 < pattern.length) {
      source += pattern[++i].replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
    } else if (c === '*') {
      if (pattern[i + 1] === '*') {
        source += '.*';
        i++;
      } else source += '[^/]*';
    } else if (c === '?' || c === '+') {
      source += c;
    } else if (c === '[') {
      const end = pattern.indexOf(']', i + 1);
      assert.ok(end > i, `unclosed [ in ${pattern}`);
      source += pattern.slice(i, end + 1);
      i = end;
    } else source += c.replace(/[.^${}()|\]\\/]/g, '\\$&');
  }
  return new RegExp(`^${source}$`);
}

/**
 * Whether a list of filter patterns selects `name`: the last pattern that
 * matches decides, and a pattern that starts with `!` deselects.
 */
function filtersMatch(patterns, name) {
  let selected = false;
  for (const pattern of patterns) {
    const negated = pattern.startsWith('!');
    if (filterPattern(negated ? pattern.slice(1) : pattern).test(name)) selected = !negated;
  }
  return selected;
}

test('filterPattern matches the examples in GitHub’s filter pattern cheat sheet, and no wider', () => {
  const cases = [
    ['feature/*', ['feature/my-branch', 'feature/your-branch'], ['feature/beta-a/my-branch', 'feature']],
    ['feature/**', ['feature/beta-a/my-branch', 'feature/your-branch', 'feature/mona/the/octocat'], ['features/x']],
    ['*', ['main', 'releases'], ['releases/x']],
    ['**', ['all/the/branches', 'every/tag'], []],
    ['*feature', ['mona-feature', 'feature', 'ver-10-feature'], ['feature-x']],
    ['v2*', ['v2', 'v2.0', 'v2.9'], ['v1.0', 'xv2']],
    ['v[12].[0-9]+.[0-9]+', ['v1.10.1', 'v2.0.0'], ['v3.0.0', 'v1.0', 'v1x0.0']],
    ['v1.?', ['v1', 'v1.'], ['v1..']],
  ];
  for (const [pattern, matching, other] of cases) {
    for (const name of matching) assert.ok(filterPattern(pattern).test(name), `${pattern} should match ${name}`);
    for (const name of other) assert.ok(!filterPattern(pattern).test(name), `${pattern} should not match ${name}`);
  }
  assert.ok(filtersMatch(['v*', '!v*-rc'], 'v1.0.0'));
  assert.ok(!filtersMatch(['v*', '!v*-rc'], 'v1.0.0-rc'));
});

/** Each release workflow, and the tags of its own series. */
const SERIES = {
  'release.yml': ['v1.2.3', 'v0.1.0', 'v3.2.1'],
  'release-book.yml': ['book-v1.2.3', 'book-v0.1.0'],
  'release-manual.yml': ['manual-v1.2.3', 'manual-v0.1.0', 'manual-v10.20.30'],
};

/** The tag patterns a workflow starts on. */
function tagPatterns(name) {
  const tags = workflow(name).on?.push?.tags;
  assert.ok(Array.isArray(tags) && tags.length > 0, `${name} has no on.push.tags`);
  return tags;
}

test('a tag of each release series starts its own release workflow and no other', () => {
  for (const [owner, tags] of Object.entries(SERIES)) {
    for (const tag of tags) {
      const started = Object.keys(SERIES).filter((name) => filtersMatch(tagPatterns(name), tag));
      assert.deepEqual(started, [owner], `${tag} starts ${started.join(', ') || 'nothing'}`);
    }
  }
});

test('a tag outside the three series starts no release workflow', () => {
  for (const tag of ['manual-v1.2', 'manual-1.2.3', 'manual-v1.2.3/x', 'theme-manual-v1.2.3', 'book-manual-v1.2.3']) {
    const started = Object.keys(SERIES).filter((name) => filtersMatch(tagPatterns(name), tag));
    assert.deepEqual(started, [], `${tag} starts ${started.join(', ')}`);
  }
});

const manual = workflow('release-manual.yml');
const packageVersion = JSON.parse(read('themes/manual/package.json')).version;

test('release-manual.yml runs on a pushed tag only', () => {
  assert.deepEqual(Object.keys(manual.on), ['push']);
  assert.deepEqual(Object.keys(manual.on.push), ['tags']);
});

test('release-manual.yml builds themes/manual into the zip the Makefile names', () => {
  const makefileAsset = /^MANUAL_THEME = (\S+)$/m.exec(read('Makefile'))?.[1];
  assert.equal(manual.env.MANUAL, 'themes/manual');
  assert.equal(manual.env.ASSET, makefileAsset);
});

test('the release attaches the zip, takes the notes, and is not marked latest', () => {
  const publish = manual.jobs.release.steps.find((step) => step.uses?.startsWith('softprops/action-gh-release@'));
  assert.ok(publish, 'no softprops/action-gh-release step');
  assert.equal(publish.with.files, '${{ env.ASSET }}.zip');
  assert.equal(publish.with.body_path, 'release-notes.md');
  assert.equal(String(publish.with.make_latest), 'false');
});

test('the README’s site.template URL is one this workflow publishes', () => {
  const url = /releases\/download\/([^/\s]+)\/([^/\s]+\.zip)/.exec(read('themes/manual/README.md'));
  assert.ok(url, 'the README gives no release URL');
  const [, tag, zip] = url;
  assert.equal(zip, `${manual.env.ASSET}.zip`);
  assert.ok(filtersMatch(tagPatterns('release-manual.yml'), tag.replace('X.Y.Z', '1.2.3')), tag);
});

test(`CHANGELOG.md has a section for package.json's version, ${packageVersion}`, () => {
  const heading = read('themes/manual/CHANGELOG.md')
    .split('\n')
    .find((line) => line.startsWith(`## [${packageVersion}]`));
  assert.ok(heading, `no "## [${packageVersion}]" heading: the release's notes guard would fail`);
});
