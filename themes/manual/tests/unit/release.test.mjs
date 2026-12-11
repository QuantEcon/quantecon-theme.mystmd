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
// what can be read from the workflow files, and that the dry run's reader
// (tests/release-workflow.mjs) fails a workflow that has drifted from it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
// The YAML parser @quantecon/theme-common depends on.
import { parse } from 'yaml';
import { JOBS, PRERELEASE, PRERELEASE_OUTPUT, SCRIPTS, readReleaseWorkflow } from '../release-workflow.mjs';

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
  'release.yml': ['v1.2.3', 'v0.1.0', 'v3.2.1', 'v4.0.0-rc.1'],
  'release-book.yml': ['book-v1.2.3', 'book-v0.1.0', 'book-v0.2.0-rc.1'],
  'release-manual.yml': ['manual-v1.2.3', 'manual-v0.1.0', 'manual-v10.20.30', 'manual-v0.2.0-rc.1'],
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
  const publish = manual.jobs.publish.steps.find((step) => step.uses?.startsWith('softprops/action-gh-release@'));
  assert.ok(publish, 'no softprops/action-gh-release step in the publish job');
  assert.deepEqual(publish.with, {
    body_path: 'release-notes.md',
    files: '${{ env.ASSET }}.zip',
    prerelease: PRERELEASE,
    make_latest: false,
  });
});

// A version with a pre-release part (4.0.0-rc.1) is a GitHub pre-release in
// every series, so a site can pin it for testing; only the lecture theme's
// other releases are marked latest. The version guard decides, from
// package.json's version, not the tag: every `book-v` and `manual-v` tag has
// a hyphen in its series prefix.
const RELEASES = {
  'release.yml': { theme: 'LECTURE', prefix: 'v', latest: "${{ needs.build.outputs.prerelease == 'false' }}" },
  'release-book.yml': { theme: 'BOOK', prefix: 'book-v', latest: false },
  'release-manual.yml': { theme: 'MANUAL', prefix: 'manual-v', latest: false },
};

/** A workflow's version guard: the build job's step with the id `version`. */
const versionGuard = (wf) => wf.jobs.build.steps.find((step) => step.id === 'version');

test('each series takes pre-release from the version guard, and only the lecture theme marks latest', () => {
  for (const [name, { latest }] of Object.entries(RELEASES)) {
    const wf = workflow(name);
    assert.match(versionGuard(wf)?.name ?? '', /^Verify tag matches themes\/\w+\/package\.json version$/, `${name}: no step with the id version`);
    assert.deepEqual(wf.jobs.build.outputs, { prerelease: PRERELEASE_OUTPUT }, `${name}: the build job's outputs`);
    assert.equal(wf.jobs.publish.needs, 'build', `${name}: the publish job's needs`);
    const publish = wf.jobs.publish.steps.find((step) => step.uses?.startsWith('softprops/action-gh-release@'));
    assert.ok(publish, `${name}: no softprops/action-gh-release step`);
    assert.equal(publish.with.prerelease, PRERELEASE, `${name}: prerelease`);
    assert.equal(publish.with.make_latest, latest, `${name}: make_latest`);
  }
});

/**
 * Runs workflow `name`'s version guard as GitHub runs it (`bash -e`, with the
 * workflow's `env:`), for a push of `tag` with the theme's package.json at
 * `version`, in a scratch directory. Returns what the step wrote to
 * GITHUB_OUTPUT, or throws if the step fails.
 */
function runVersionGuard(name, version, tag) {
  const wf = workflow(name);
  const dir = mkdtempSync(join(tmpdir(), 'release-guard-'));
  try {
    const theme = join(dir, wf.env[RELEASES[name].theme]);
    mkdirSync(theme, { recursive: true });
    writeFileSync(join(theme, 'package.json'), JSON.stringify({ version }));
    writeFileSync(join(dir, 'step.sh'), versionGuard(wf).run);
    const output = join(dir, 'output');
    writeFileSync(output, '');
    execFileSync('bash', ['-e', 'step.sh'], {
      cwd: dir,
      env: {
        PATH: [dirname(process.execPath), process.env.PATH].join(delimiter),
        ...wf.env,
        GITHUB_REF_NAME: tag,
        GITHUB_OUTPUT: output,
      },
      stdio: 'pipe',
    });
    return readFileSync(output, 'utf8');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('the version guard marks a version with a pre-release part, and only one, in every series', () => {
  const versions = { '0.1.0': false, '3.2.1': false, '10.20.30': false, '0.2.0-rc.1': true, '4.0.0-beta': true };
  for (const [name, { prefix }] of Object.entries(RELEASES)) {
    for (const [version, prerelease] of Object.entries(versions)) {
      const tag = `${prefix}${version}`;
      assert.equal(runVersionGuard(name, version, tag), `prerelease=${prerelease}\n`, `${name}, ${tag}`);
    }
    assert.throws(() => runVersionGuard(name, '0.1.0', `${prefix}0.1.1`), /Command failed/, `${name} passed a wrong tag`);
  }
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

test('only the publish job can write, and it runs nothing from the repository', () => {
  assert.deepEqual(manual.permissions, {});
  assert.deepEqual(manual.jobs.build.permissions, { contents: 'read' });
  assert.deepEqual(manual.jobs.publish.permissions, { contents: 'write' });
  assert.equal(manual.jobs.publish.needs, 'build');
  const checkout = manual.jobs.build.steps.find((step) => step.uses?.startsWith('actions/checkout@'));
  assert.equal(checkout.with['persist-credentials'], false, 'the checkout keeps its token');
  assert.equal(checkout.with['fetch-depth'], 0, 'the checkout has no history to find main in');
  assert.deepEqual(
    manual.jobs.publish.steps.map((step) => step.uses.split('@')[0]),
    ['actions/download-artifact', 'softprops/action-gh-release'],
  );
});

test('the publish job pins each action to a commit, with its version in a comment', () => {
  const text = read('.github/workflows/release-manual.yml');
  const publishJob = text.slice(text.indexOf('\n  publish:\n'));
  const uses = publishJob.split('\n').filter((line) => /^\s+(- )?uses:/.test(line));
  assert.equal(uses.length, 2);
  for (const line of uses) assert.match(line, /uses: [\w.-]+\/[\w.-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/, line);
  // Dependabot updates a pin and its comment together.
  const dependabot = parse(read('.github/dependabot.yml'));
  assert.ok(
    dependabot.updates.some((update) => update['package-ecosystem'] === 'github-actions' && update.directory === '/'),
    'Dependabot does not update the workflows\' actions',
  );
});

test('CI runs the release dry run on the release build job\'s runner', () => {
  const ci = workflow('ci.yml');
  const jobs = Object.entries(ci.jobs).filter(([, job]) =>
    job.steps?.some((step) => step.run === 'npm run test:release -w themes/manual'),
  );
  assert.equal(jobs.length, 1, `jobs that run the dry run: ${jobs.map(([id]) => id).join(', ') || 'none'}`);
  assert.equal(jobs[0][1]['runs-on'], manual.jobs.build['runs-on']);
});

test('the dry run reads every step it runs, and what the artifact carries, from release-manual.yml', () => {
  const { env, scripts, artifact, publish } = readReleaseWorkflow(manual);
  assert.deepEqual(env, { MANUAL: 'themes/manual', ASSET: 'quantecon-theme-manual' });
  assert.deepEqual(Object.keys(scripts), Object.keys(SCRIPTS));
  for (const script of Object.values(scripts)) assert.ok(script.trim());
  assert.deepEqual(artifact, { name: 'release', files: ['quantecon-theme-manual.zip', 'release-notes.md'] });
  assert.deepEqual(publish, { files: 'quantecon-theme-manual.zip', body_path: 'release-notes.md' });
});

/** The build job's step named `name`, in `wf`. */
const stepOf = (wf, name) => wf.jobs.build.steps.find((step) => step.name === name);
const stepIndex = (wf, name) => wf.jobs.build.steps.findIndex((step) => step.name === name);

/** Changes to release-manual.yml that the dry run's reader must fail, each with the error it gives. */
const DRIFTS = [
  ['a step between Build and Assemble', /the build job has 12 steps, not 11/, (wf) =>
    wf.jobs.build.steps.splice(stepIndex(wf, SCRIPTS.assemble), 0, { run: 'cp extra.js "$MANUAL/build/server/"' })],
  ['a step after Assemble that zips again', /the build job has 12 steps/, (wf) =>
    wf.jobs.build.steps.splice(stepIndex(wf, SCRIPTS.assemble) + 1, 0, { name: 'Zip', run: 'zip -r x.zip dist' })],
  ['the unit tests removed', /the build job has 10 steps/, (wf) =>
    wf.jobs.build.steps.splice(wf.jobs.build.steps.findIndex((step) => step.run === 'npm run test:unit'), 1)],
  ['the two guards swapped', /build step 4 \(Verify tag matches/, (wf) => {
    const i = stepIndex(wf, SCRIPTS.verify);
    const steps = wf.jobs.build.steps;
    [steps[i], steps[i + 1]] = [steps[i + 1], steps[i]];
  }],
  ['the main guard moved after the build', /build step 3 \(Verify the tagged commit is on main\)/, (wf) => {
    const [guard] = wf.jobs.build.steps.splice(stepIndex(wf, SCRIPTS['on-main']), 1);
    wf.jobs.build.steps.splice(stepIndex(wf, SCRIPTS.build) + 1, 0, guard);
  }],
  ['`npm ci` changed', /has run: "npm install", not "npm ci"/, (wf) => {
    wf.jobs.build.steps.find((step) => step.run === 'npm ci').run = 'npm install';
  }],
  ['an `if:` on the assemble step', /has the keys name, run, if/, (wf) => {
    stepOf(wf, SCRIPTS.assemble).if = 'always()';
  }],
  ['a `working-directory` on the build step', /has the keys/, (wf) => {
    stepOf(wf, SCRIPTS.build)['working-directory'] = 'themes';
  }],
  ['an expression in a script', /script uses an expression/, (wf) => {
    stepOf(wf, SCRIPTS.verify).run += 'echo ${{ github.ref_name }}\n';
  }],
  ['`env` on the build job', /the build job has/, (wf) => {
    wf.jobs.build.env = { NODE_OPTIONS: '--max-old-space-size=8192' };
  }],
  ['`defaults` on the workflow', /the workflow has the keys/, (wf) => {
    wf.defaults = { run: { shell: 'bash' } };
  }],
  ['write access for the build job', /the build job has/, (wf) => {
    wf.jobs.build.permissions = { contents: 'write' };
  }],
  ['write access for every job', /the workflow's permissions are/, (wf) => {
    wf.permissions = { contents: 'write' };
  }],
  ['a checkout that keeps its token', /build step 1 \(actions\/checkout\) has the keys uses, not uses, with/, (wf) => {
    delete wf.jobs.build.steps[0].with;
  }],
  ['a checkout in the publish job', /the publish job has 3 steps/, (wf) => {
    wf.jobs.publish.steps.unshift({ uses: 'actions/checkout@v7' });
  }],
  ['the release action on a movable tag', /is not pinned to a full commit SHA/, (wf) => {
    wf.jobs.publish.steps[1].uses = 'softprops/action-gh-release@v3';
  }],
  ['another action in place of the release action', /uses ncipollo\/release-action@/, (wf) => {
    wf.jobs.publish.steps[1].uses = `ncipollo/release-action@${'0'.repeat(40)}`;
  }],
  ['a release marked latest', /has with: /, (wf) => {
    wf.jobs.publish.steps[1].with.make_latest = true;
  }],
  ['a pre-release version published as a full release', /has with: /, (wf) => {
    delete wf.jobs.publish.steps[1].with.prerelease;
  }],
  ['pre-release read from the tag, whose prefix has a hyphen', /has with: /, (wf) => {
    wf.jobs.publish.steps[1].with.prerelease = "${{ contains(github.ref_name, '-') }}";
  }],
  ['the version guard without its id', /has the keys name, run, not name, id, run/, (wf) => {
    delete stepOf(wf, SCRIPTS.verify).id;
  }],
  ['the build job without its prerelease output', /the build job has/, (wf) => {
    delete wf.jobs.build.outputs;
  }],
  ['a third job', /the jobs are build, publish, notify/, (wf) => {
    wf.jobs.notify = { 'runs-on': 'ubuntu-latest', steps: [{ run: 'true' }] };
  }],
];

test('the dry run\'s reader fails release-manual.yml with a step added, removed, moved or changed', () => {
  for (const [what, error, change] of DRIFTS) {
    const wf = structuredClone(manual);
    change(wf);
    assert.throws(() => readReleaseWorkflow(wf), error, what);
  }
});

/** A deep copy of JOBS, keeping its SCRIPT symbols, which structuredClone cannot copy. */
const copy = (value) =>
  Array.isArray(value)
    ? value.map(copy)
    : value && typeof value === 'object'
      ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, copy(item)]))
      : value;

test('the dry run\'s reader fails an artifact that does not carry what the publish step attaches', () => {
  // Each change is made to the workflow and to the reader's expected steps
  // alike, so only the reader's own artifact checks stand in its way.
  const cases = [
    ['an attached file the artifact does not carry', /the publish step's files, other.zip, is not in the artifact/, (steps) => {
      steps.publish[1].with.files = 'other.zip';
    }],
    ['notes the artifact does not carry', /the publish step's body_path, notes.md, is not in the artifact/, (steps) => {
      steps.publish[1].with.body_path = 'notes.md';
    }],
    ['an artifact downloaded by another name', /the publish job downloads other, not release/, (steps) => {
      steps.publish[0].with.name = 'other';
    }],
    ['a file in a folder', /the upload step's dist\/quantecon-theme-manual.zip is not a file name/, (steps) => {
      steps.build.at(-1).with.path = 'dist/${{ env.ASSET }}.zip\nrelease-notes.md\n';
    }],
    ['an expression the dry run cannot fill in', /an expression the dry run cannot fill in/, (steps) => {
      steps.build.at(-1).with.path = '${{ github.ref_name }}.zip\nrelease-notes.md\n';
    }],
  ];
  for (const [what, error, change] of cases) {
    const wf = structuredClone(manual);
    const jobs = copy(JOBS);
    change({ build: wf.jobs.build.steps, publish: wf.jobs.publish.steps });
    change({ build: jobs.build.steps, publish: jobs.publish.steps });
    assert.throws(() => readReleaseWorkflow(wf, jobs), error, what);
  }
  assert.doesNotThrow(() => readReleaseWorkflow(structuredClone(manual), copy(JOBS)));
});
