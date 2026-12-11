// Reads .github/workflows/release-manual.yml for tests/release-dry-run.sh,
// and fails unless the workflow has exactly the jobs, settings and steps in
// JOBS below, in that order. A step added, removed, moved or changed anywhere
// in the workflow fails it, as does a setting the dry run cannot reproduce
// (`defaults`, a job's `env`, `if`, `shell`, `working-directory`, an
// expression in a script), so the steps the dry run runs are the release's.
// tests/unit/release.test.mjs checks that each kind of change fails.
//
// Run as a script, it writes what the dry run needs into a directory:
//
//   node release-workflow.mjs <workflow.yml> <dir>
//
//   <dir>/env           the workflow's `env:`, one NAME=value a line
//   <dir>/<key>.sh      the `run:` script of each step in SCRIPTS
//   <dir>/release.json  the files the artifact carries from the build job to
//                       the publish job, and the publish step's `files` and
//                       `body_path`, with `${{ env.NAME }}` filled in
import { readFileSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';
// The YAML parser @quantecon/theme-common depends on.
import { parse } from 'yaml';

/** The steps whose `run:` scripts the dry run runs, by their names in the workflow. */
export const SCRIPTS = {
  'on-main': 'Verify the tagged commit is on main',
  verify: 'Verify tag matches themes/manual/package.json version',
  notes: 'Extract release notes from themes/manual/CHANGELOG.md',
  build: 'Build',
  assemble: 'Assemble theme bundle and zip',
};

/** Stands for a `run:` script the dry run runs: any text with no `${{ }}`. */
const SCRIPT = Symbol('script');

/**
 * The build job's `prerelease` output, which the version guard (the step with
 * the id `version`) writes: true when package.json's version has a
 * pre-release part (0.2.0-rc.1). The version decides, not the tag, since
 * every `manual-v` tag has a hyphen.
 */
export const PRERELEASE_OUTPUT = '${{ steps.version.outputs.prerelease }}';

/** The publish step's `prerelease`: the build job's output, compared with a value. */
export const PRERELEASE = "${{ needs.build.outputs.prerelease == 'true' }}";

/**
 * Each job's settings and steps, in order. A step must have exactly the keys
 * given. `uses` names the action, at any version; in a job marked `pinned`
 * the version must be a full commit SHA. `run` is matched exactly, or is
 * SCRIPT. Every other value is matched exactly.
 */
export const JOBS = {
  build: {
    settings: {
      name: 'Build manual theme zip',
      'runs-on': 'ubuntu-latest',
      'timeout-minutes': 30,
      permissions: { contents: 'read' },
      outputs: { prerelease: PRERELEASE_OUTPUT },
    },
    steps: [
      { uses: 'actions/checkout', with: { 'fetch-depth': 0, 'persist-credentials': false } },
      { uses: 'actions/setup-node', with: { 'node-version': 24, cache: 'npm' } },
      { name: SCRIPTS['on-main'], run: SCRIPT },
      { name: SCRIPTS.verify, id: 'version', run: SCRIPT },
      { name: SCRIPTS.notes, run: SCRIPT },
      { run: 'npm ci' },
      { run: 'npm run compile' },
      { run: 'npm run test:unit' },
      { name: SCRIPTS.build, 'timeout-minutes': 20, run: SCRIPT },
      { name: SCRIPTS.assemble, run: SCRIPT },
      {
        name: 'Upload the zip and the release notes',
        uses: 'actions/upload-artifact',
        with: {
          name: 'release',
          path: '${{ env.ASSET }}.zip\nrelease-notes.md\n',
          'if-no-files-found': 'error',
          'retention-days': 7,
        },
      },
    ],
  },
  publish: {
    pinned: true,
    settings: {
      name: 'Publish manual theme release',
      needs: 'build',
      'runs-on': 'ubuntu-latest',
      'timeout-minutes': 10,
      permissions: { contents: 'write' },
    },
    steps: [
      { name: 'Download the zip and the release notes', uses: 'actions/download-artifact', with: { name: 'release' } },
      {
        name: 'Publish GitHub Release',
        uses: 'softprops/action-gh-release',
        with: {
          body_path: 'release-notes.md',
          files: '${{ env.ASSET }}.zip',
          prerelease: PRERELEASE,
          make_latest: false,
        },
      },
    ],
  },
};

const TOP_LEVEL = ['name', 'on', 'permissions', 'env', 'jobs'];

const fail = (message) => {
  throw new Error(message);
};
const sameKeys = (a, b) => isDeepStrictEqual(Object.keys(a).sort(), [...b].sort());
const keyList = (object) => Object.keys(object).join(', ');
const label = (step) => step.name ?? step.uses ?? step.run;

/** `${{ env.NAME }}` filled in from `env`; any other expression fails. */
function expand(value, env, where) {
  const out = String(value).replace(/\$\{\{\s*env\.([A-Za-z_]\w*)\s*\}\}/g, (_, name) =>
    name in env ? env[name] : fail(`${where}: no env ${name}`),
  );
  if (out.includes('${{')) fail(`${where}: an expression the dry run cannot fill in: ${value}`);
  return out;
}

/** Fails unless `step` is `expected`, as JOBS describes it. */
function checkStep(step, expected, pinned, where) {
  if (!sameKeys(step, Object.keys(expected))) {
    fail(`${where} has the keys ${keyList(step)}, not ${keyList(expected)}`);
  }
  for (const [key, want] of Object.entries(expected)) {
    const value = step[key];
    if (key === 'uses') {
      const [action, version, ...rest] = String(value).split('@');
      if (action !== want || !version || rest.length) fail(`${where} uses ${value}, not ${want}`);
      const sha = /^[0-9a-f]{40}$/.test(version);
      if (pinned && !sha) fail(`${where}: ${value} is not pinned to a full commit SHA`);
      if (!pinned && !sha && !/^v\d+(\.\d+)*$/.test(version)) fail(`${where}: ${value} is not at a version`);
    } else if (want === SCRIPT) {
      if (typeof value !== 'string') fail(`${where} has no run script`);
      if (value.includes('${{')) fail(`${where}'s script uses an expression`);
    } else if (!isDeepStrictEqual(value, want)) {
      fail(`${where} has ${key}: ${JSON.stringify(value)}, not ${JSON.stringify(want)}`);
    }
  }
}

/**
 * Checks a parsed release-manual.yml against `jobs` (JOBS unless a test
 * passes a changed copy), and returns its `env`, the scripts in SCRIPTS (by
 * key), the files its artifact carries, and the publish step's `files` and
 * `body_path`.
 */
export function readReleaseWorkflow(wf, jobs = JOBS) {
  if (!sameKeys(wf, TOP_LEVEL)) {
    fail(`the workflow has the keys ${keyList(wf)}, not ${TOP_LEVEL.join(', ')}`);
  }
  if (!isDeepStrictEqual(wf.permissions, {})) fail(`the workflow's permissions are ${JSON.stringify(wf.permissions)}, not {}`);
  const env = {};
  for (const [key, value] of Object.entries(wf.env ?? {})) {
    if (!/^[A-Za-z_]\w*$/.test(key) || /\n|\$\{\{/.test(String(value))) fail(`env ${key} cannot be set here`);
    env[key] = String(value);
  }
  if (!isDeepStrictEqual(Object.keys(wf.jobs ?? {}), Object.keys(jobs))) {
    fail(`the jobs are ${keyList(wf.jobs ?? {})}, not ${keyList(jobs)}`);
  }

  const scripts = {};
  const uses = {};
  for (const [id, { settings, steps: expected, pinned = false }] of Object.entries(jobs)) {
    const job = wf.jobs[id];
    const { steps = [], ...rest } = job ?? {};
    if (!isDeepStrictEqual(rest, settings)) {
      fail(`the ${id} job has ${JSON.stringify(rest)}, not ${JSON.stringify(settings)}`);
    }
    if (steps.length !== expected.length) {
      fail(
        `the ${id} job has ${steps.length} steps, not ${expected.length}: ` +
          `${steps.map(label).join(' | ')}; the dry run knows ${expected.map(label).join(' | ')}`,
      );
    }
    steps.forEach((step, i) => {
      checkStep(step, expected[i], pinned, `${id} step ${i + 1} (${label(expected[i])})`);
      for (const [key, name] of Object.entries(SCRIPTS)) if (step.name === name) scripts[key] = step.run;
      if (step.uses) uses[step.uses.split('@')[0]] = step;
    });
  }

  // The publish job's workspace holds what the artifact carries, each file
  // at the path it was uploaded from: every path is a file at the workspace
  // root, so the upload keeps it as it is, and the download, with no `path`,
  // writes it to the same place.
  const upload = uses['actions/upload-artifact'].with;
  const download = uses['actions/download-artifact'].with;
  const release = uses['softprops/action-gh-release'].with;
  if (download.name !== upload.name) fail(`the publish job downloads ${download.name}, not ${upload.name}`);
  const files = expand(upload.path, env, 'the upload step')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  for (const file of files) {
    if (!/^[\w.-]+$/.test(file) || file.startsWith('.')) fail(`the upload step's ${file} is not a file name`);
  }
  const publish = {
    files: expand(release.files, env, 'the publish step'),
    body_path: expand(release.body_path, env, 'the publish step'),
  };
  for (const [key, file] of Object.entries(publish)) {
    if (!files.includes(file)) fail(`the publish step's ${key}, ${file}, is not in the artifact (${files.join(', ')})`);
  }
  return { env, scripts, artifact: { name: upload.name, files }, publish };
}

/** readReleaseWorkflow on the workflow file at `path`. */
export const readReleaseWorkflowFile = (path) => readReleaseWorkflow(parse(readFileSync(path, 'utf8')));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [file, dir] = process.argv.slice(2);
  try {
    const { env, scripts, artifact, publish } = readReleaseWorkflowFile(file);
    writeFileSync(`${dir}/env`, Object.entries(env).map(([key, value]) => `${key}=${value}\n`).join(''));
    for (const [key, script] of Object.entries(scripts)) writeFileSync(`${dir}/${key}.sh`, script);
    writeFileSync(`${dir}/release.json`, `${JSON.stringify({ artifact, publish }, null, 2)}\n`);
  } catch (error) {
    console.error(`dry run: FAIL: ${file}: ${error.message}`);
    process.exit(1);
  }
}
