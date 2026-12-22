/**
 * scripts/topojson.mjs, which writes plotly.js's 18 maps into the theme's
 * public folder before every build (npm run build:topojson): from the
 * installed plotly.js, whose npm package ships them in
 * dist/plotly-geo-assets.js, and from stand-ins for a plotly.js that ships
 * dist/topojson/ again, or that gives a wrong version or too few maps.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../../scripts/topojson.mjs', import.meta.url));
const PLOTLY = dirname(createRequire(SCRIPT).resolve('plotly.js/package.json'));
const PLOTLY_VERSION = JSON.parse(readFileSync(join(PLOTLY, 'package.json'), 'utf8')).version;

/** Every map a site needs: each scope plotly.js's geo subplot takes, at 1:110m and 1:50m. */
const SCOPES = ['world', 'usa', 'europe', 'asia', 'africa', 'north-america', 'south-america', 'oceania', 'antarctica'];
const MAPS = SCOPES.flatMap((scope) => [`${scope}_110m`, `${scope}_50m`]).sort();

const scratch = mkdtempSync(join(tmpdir(), 'manual-topojson-'));
after(() => rmSync(scratch, { recursive: true, force: true }));
let n = 0;
const dir = (name) => join(scratch, `${name}-${++n}`);

/** Runs the script into a fresh folder, with the plotly.js package at `plotly` if given. */
function run(plotly) {
  const out = dir('out');
  const args = [SCRIPT, out, ...(plotly ? [plotly] : [])];
  const result = spawnSync(process.execPath, args, { encoding: 'utf8', timeout: 60_000 });
  return { ...result, out };
}

/** A tiny topology, as plotly.js's maps are, named for its map. */
const topology = (name) => ({ type: 'Topology', objects: { land: { type: 'GeometryCollection', geometries: [] } }, arcs: [], name });

/**
 * A stand-in plotly.js package: its package.json at `version`, and a
 * dist/plotly-geo-assets.js shaped as plotly.js's, a UMD that exports
 * `{ topojson, version: assets }` through its CommonJS branch and sets
 * `window.Plotly`, so a plain require() of it would throw; or, with
 * `topojsonDir`, a dist/topojson/ folder of those maps.
 */
function fakePlotly({ version = '9.9.9', assets = version, maps = MAPS, geoAssets = true, topojsonDir = false, notTopology = [], exportsNothing = false } = {}) {
  const root = dir('plotly');
  mkdirSync(join(root, 'dist'), { recursive: true });
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'plotly.js', version }));
  if (geoAssets) {
    const topojson = Object.fromEntries(maps.map((name) => [name, notTopology.includes(name) ? name : topology(name)]));
    writeFileSync(
      join(root, 'dist', 'plotly-geo-assets.js'),
      exportsNothing
        ? 'window.Plotly = {};\n'
        : `(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.moduleName = factory();
})(typeof self !== "undefined" ? self : this, () => {
  var Plotly = { topojson: ${JSON.stringify(topojson)}, version: ${JSON.stringify(assets)} };
  window.Plotly = Plotly;
  return Plotly;
});
`,
    );
  }
  if (topojsonDir) {
    mkdirSync(join(root, 'dist', 'topojson'));
    for (const name of maps) {
      writeFileSync(join(root, 'dist', 'topojson', `${name}.json`), JSON.stringify({ ...topology(name), from: 'dist/topojson' }));
    }
  }
  return root;
}

const written = (out) =>
  readdirSync(out)
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.replace(/\.json$/, ''))
    .sort();

test("the installed plotly.js's 18 maps are written, each a topology, world_110m among them", () => {
  const { status, stdout, stderr, out } = run();
  assert.equal(status, 0, stderr);
  assert.match(stdout, new RegExp(`Wrote 18 topojson files from plotly\\.js ${PLOTLY_VERSION.replace(/\./g, '\\.')}'s `));
  assert.deepEqual(written(out), MAPS);
  for (const name of MAPS) {
    const map = JSON.parse(readFileSync(join(out, `${name}.json`), 'utf8'));
    assert.equal(map.type, 'Topology', name);
    for (const layer of ['land', 'coastlines', 'countries', 'ocean']) assert.ok(map.objects[layer], `${name}: ${layer}`);
  }
});

test('the maps are read from dist/plotly-geo-assets.js, where plotly.js has no dist/topojson/', () => {
  const plotly = fakePlotly();
  const { status, stdout, stderr, out } = run(plotly);
  assert.equal(status, 0, stderr);
  assert.match(stdout, /Wrote 18 topojson files from plotly\.js 9\.9\.9's dist\/plotly-geo-assets\.js/);
  assert.deepEqual(written(out), MAPS);
  assert.deepEqual(JSON.parse(readFileSync(join(out, 'world_110m.json'), 'utf8')), topology('world_110m'));
});

test('dist/topojson/ is used first, if plotly.js ships it again', () => {
  // The geo-assets file is there too, with a version that would fail: it is not read.
  const plotly = fakePlotly({ assets: '0.0.0', topojsonDir: true });
  const { status, stdout, stderr, out } = run(plotly);
  assert.equal(status, 0, stderr);
  assert.match(stdout, /Wrote 18 topojson files from plotly\.js 9\.9\.9's dist\/topojson\//);
  assert.equal(JSON.parse(readFileSync(join(out, 'usa_50m.json'), 'utf8')).from, 'dist/topojson');
});

test("the build fails when the geo-assets file is not the installed plotly.js's version", () => {
  const { status, stderr } = run(fakePlotly({ version: '9.9.9', assets: '9.9.8' }));
  assert.equal(status, 1);
  assert.match(stderr, /topojson: .*plotly-geo-assets\.js is from plotly\.js 9\.9\.8, but the installed plotly\.js is 9\.9\.9/);
});

test('the build fails unless all 18 maps are written', () => {
  for (const missing of ['world_110m', 'antarctica_50m']) {
    const { status, stderr } = run(fakePlotly({ maps: MAPS.filter((name) => name !== missing) }));
    assert.equal(status, 1, missing);
    assert.match(stderr, new RegExp(`topojson: plotly\\.js 9\\.9\\.9's dist/plotly-geo-assets\\.js has no ${missing}\\.json`));
  }
  const folder = run(fakePlotly({ geoAssets: false, topojsonDir: true, maps: MAPS.slice(1) }));
  assert.equal(folder.status, 1);
  assert.match(folder.stderr, new RegExp(`dist/topojson/ has no ${MAPS[0]}\\.json`));
});

test('the build fails when the geo-assets file exports no maps', () => {
  const { status, stderr } = run(fakePlotly({ exportsNothing: true }));
  assert.equal(status, 1);
  assert.match(stderr, /topojson: .*plotly-geo-assets\.js exports no topojson/);
});

test('the build fails when a map is not a TopoJSON topology', () => {
  const { status, stderr } = run(fakePlotly({ notTopology: ['world_110m', 'usa_50m'] }));
  assert.equal(status, 1);
  assert.match(stderr, /topojson: plotly\.js 9\.9\.9's dist\/plotly-geo-assets\.js gives world_110m\.json, usa_50m\.json not as a TopoJSON topology/);
});

test('the build fails when plotly.js ships neither, or is not there', () => {
  const neither = run(fakePlotly({ geoAssets: false }));
  assert.equal(neither.status, 1);
  assert.match(neither.stderr, /topojson: plotly\.js 9\.9\.9 has neither .*dist\/topojson nor .*plotly-geo-assets\.js/);
  const none = run(dir('empty'));
  assert.equal(none.status, 1);
  assert.match(none.stderr, /topojson: no plotly\.js package\.json in /);
});
