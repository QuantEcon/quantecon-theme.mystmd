/**
 * tests/plotly-bundle.mjs, which the release dry run runs on the zip's theme
 * (tests/release-dry-run.sh): run here on stand-in bundles, laid out as
 * `make build-manual` lays one out, whose scripts carry the strings it looks
 * for, as minified plotly.js, maplibre-gl and mapbox-gl carry them.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../plotly-bundle.mjs', import.meta.url));
const FOLDERS = ['server/client/_assets', 'server/server/_assets', 'renderer/client/_assets', 'renderer/server/_assets'];

/** A plotly.js chunk as the build minifies it: the chart class, its version, and its map library. */
const plotly = (version, maps = 'maplibre-gl-js/blob/v6.20.0/LICENSE.txt') =>
  `var e=\`js-plotly-plot\`;t.version=\`${version}\`;var l=\`${maps}\`;`;
/** plotly.js 2.35's chunk: maplibre-gl 4.5.2's package.json, and mapbox-gl 1.13.4. */
const OLD_PLOTLY =
  'var e=`js-plotly-plot`;t.version=`2.35.3`;' +
  'var p={name:`maplibre-gl`,description:`BSD licensed community fork of mapbox-gl, a WebGL interactive maps library`,version:`4.5.2`};' +
  'var u=`https://api.mapbox.com`,c=`mapboxgl-ctrl`;';

const scratch = mkdtempSync(join(tmpdir(), 'manual-plotly-bundle-'));
after(() => rmSync(scratch, { recursive: true, force: true }));
let n = 0;

/** A bundle with `files` (path → text), and the theme's other scripts in each folder. */
function bundle(files) {
  const root = join(scratch, `bundle-${++n}`);
  for (const folder of FOLDERS) {
    mkdirSync(join(root, folder), { recursive: true });
    writeFileSync(join(root, folder, 'root-abc.js'), 'export const a=1;');
  }
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

/** One plotly.js chunk in each folder, as the theme's build has. */
const ONE_EACH = Object.fromEntries(FOLDERS.map((folder) => [`${folder}/plotly-x.js`, plotly('4.3.1')]));

const check = (root, version = '4.3.1') =>
  spawnSync(process.execPath, [SCRIPT, root, version], { encoding: 'utf8', timeout: 30_000 });

test("a bundle with one plotly.js chunk in each folder, the theme's version, passes", () => {
  const { status, stdout, stderr } = check(bundle(ONE_EACH));
  assert.equal(status, 0, stderr);
  for (const folder of FOLDERS) assert.match(stdout, new RegExp(`ok: ${folder}/plotly-x\\.js is plotly\\.js 4\\.3\\.1`));
  assert.match(stdout, /ok: no maplibre-gl 4 or older, and no mapbox-gl/);
});

test("a second plotly.js chunk, as jupyterlab-plotly's plotly.js 2.35 would add, fails", () => {
  const root = bundle({ ...ONE_EACH, 'renderer/client/_assets/plotly-y.js': OLD_PLOTLY });
  const { status, stderr } = check(root);
  assert.equal(status, 1);
  assert.match(stderr, /FAIL: renderer\/client\/_assets holds 2 plotly\.js chunks: plotly-x\.js, plotly-y\.js/);
  assert.match(stderr, /FAIL: renderer\/client\/_assets\/plotly-y\.js is plotly\.js 2\.35\.3, not 4\.3\.1/);
  assert.match(stderr, /FAIL: renderer\/client\/_assets\/plotly-y\.js carries maplibre-gl 4/);
  assert.match(stderr, /FAIL: renderer\/client\/_assets\/plotly-y\.js carries mapbox-gl \(api\.mapbox\.com\)/);
  assert.match(stderr, /FAIL: renderer\/client\/_assets\/plotly-y\.js carries mapbox-gl \(mapboxgl-\)/);
});

test('a plotly.js chunk of another version fails', () => {
  const { status, stderr } = check(bundle(ONE_EACH), '4.3.2');
  assert.equal(status, 1);
  assert.match(stderr, /FAIL: server\/client\/_assets\/plotly-x\.js is plotly\.js 4\.3\.1, not 4\.3\.2/);
});

test('maplibre-gl 4, by its licence URL, or mapbox-gl in any script fails', () => {
  const root = bundle({
    ...ONE_EACH,
    'renderer/client/_assets/maps-a.js': 'var l=`maplibre-gl-js/blob/v4.7.1/LICENSE.txt`;',
    'server/client/_assets/maps-b.js': 'var c=`mapboxgl-canvas`;',
  });
  const { status, stderr } = check(root);
  assert.equal(status, 1);
  assert.match(stderr, /FAIL: renderer\/client\/_assets\/maps-a\.js carries maplibre-gl 4/);
  assert.match(stderr, /FAIL: server\/client\/_assets\/maps-b\.js carries mapbox-gl \(mapboxgl-\)/);
});

test('a bundle with no plotly.js chunk fails', () => {
  const { status, stderr } = check(bundle({}));
  assert.equal(status, 1);
  assert.match(stderr, /FAIL: no plotly\.js chunk in /);
});
