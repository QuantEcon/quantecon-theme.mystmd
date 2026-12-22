/**
 * Writes plotly.js's topojson files, the maps a geographic Plotly chart
 * draws its land, coasts and borders from, into the theme's public folder,
 * so a site serves them itself (npm run build:topojson, before every build).
 * app/outputs.ts points a chart's `topojsonURL` at them; plotly.js's own
 * default is https://cdn.plot.ly/.
 *
 * The maps come from the installed plotly.js, so they follow it. Up to 3.5.0
 * plotly.js shipped them as files in `dist/topojson/`; from 3.5.1 its npm
 * package leaves that folder out, but still ships the same 18 maps in
 * `dist/plotly-geo-assets.js`, a CommonJS bundle that exports
 * `{ topojson, version }`. The script copies `dist/topojson/*.json` when the
 * folder is there, and otherwise writes each map in the geo-assets file as
 * `<name>.json`. That file ends by setting `window.Plotly`, so it is run in a
 * `node:vm` context with a stub `module` and `window`, and its exports are
 * read from the stub `module`. A vm context is not a security boundary: this
 * trusts the lockfile's plotly.js, as the theme already does when it ships
 * plotly.js to readers.
 *
 * It fails, so a release never goes out without them, when plotly.js does
 * not resolve, when the geo-assets file's version is not the installed
 * plotly.js's, or unless all 18 maps are written, each a TopoJSON topology:
 * world, usa and the six continents and Antarctica, each at 1:110m and 1:50m.
 *
 * Licences: the files are plotly.js's, under its MIT licence. Countries,
 * coastlines, land and ocean are made from United Nations geodata, which
 * carries the UN's disclaimer: "The boundaries and names shown and the
 * designations used on this map do not imply official endorsement or
 * acceptance by the United Nations." Lakes, rivers and subunits are made
 * from Natural Earth's public-domain data.
 *
 * Usage: node scripts/topojson.mjs <output_dir> [<plotly.js_dir>]
 * <plotly.js_dir> is the plotly.js package to read, by default the one the
 * theme resolves; the unit tests (tests/unit/topojson.test.mjs) pass one.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { runInNewContext } from 'node:vm';

/** The maps a site needs: every scope plotly.js's geo subplot takes, at both resolutions. */
const SCOPES = ['world', 'usa', 'europe', 'asia', 'africa', 'north-america', 'south-america', 'oceania', 'antarctica'];
const EXPECTED = SCOPES.flatMap((scope) => [`${scope}_110m.json`, `${scope}_50m.json`]);

const fail = (message) => {
  console.error(`topojson: ${message}`);
  process.exit(1);
};

const [out, dir] = process.argv.slice(2);
if (!out) {
  console.error('Usage: node scripts/topojson.mjs <output_dir> [<plotly.js_dir>]');
  process.exit(1);
}

let plotly = dir && resolve(dir);
if (!plotly) {
  try {
    plotly = dirname(createRequire(import.meta.url).resolve('plotly.js/package.json'));
  } catch {
    fail('plotly.js does not resolve; run npm ci');
  }
}
let version;
try {
  ({ version } = JSON.parse(readFileSync(join(plotly, 'package.json'), 'utf8')));
} catch {
  fail(`no plotly.js package.json in ${plotly}`);
}

const folder = join(plotly, 'dist', 'topojson');
const files = existsSync(folder) ? readdirSync(folder).filter((f) => f.endsWith('.json')) : [];
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
let source;
if (files.length > 0) {
  for (const file of files) copyFileSync(join(folder, file), join(out, file));
  source = 'dist/topojson/';
} else {
  const assets = join(plotly, 'dist', 'plotly-geo-assets.js');
  if (!existsSync(assets)) fail(`plotly.js ${version} has neither ${folder} nor ${assets}`);
  const sandbox = { module: { exports: {} }, window: {} };
  try {
    runInNewContext(readFileSync(assets, 'utf8'), sandbox, { filename: assets, timeout: 30_000 });
  } catch (error) {
    fail(`${assets} did not run: ${error instanceof Error ? error.message : String(error)}`);
  }
  const { topojson, version: assetsVersion } = sandbox.module.exports ?? {};
  if (!topojson || typeof topojson !== 'object') fail(`${assets} exports no topojson`);
  if (assetsVersion !== version) {
    fail(`${assets} is from plotly.js ${assetsVersion}, but the installed plotly.js is ${version}`);
  }
  for (const [name, map] of Object.entries(topojson)) writeFileSync(join(out, `${name}.json`), JSON.stringify(map));
  source = 'dist/plotly-geo-assets.js';
}

const written = new Set(readdirSync(out));
const missing = EXPECTED.filter((file) => !written.has(file));
if (missing.length > 0) fail(`plotly.js ${version}'s ${source} has no ${missing.join(', ')}`);
// Each file must be a TopoJSON topology, as plotly.js's geo subplot reads it,
// so a change to the maps' format fails here rather than as a blank map.
const isTopology = (file) => {
  try {
    return JSON.parse(readFileSync(join(out, file), 'utf8'))?.type === 'Topology';
  } catch {
    return false;
  }
};
const broken = EXPECTED.filter((file) => !isTopology(file));
if (broken.length > 0) fail(`plotly.js ${version}'s ${source} gives ${broken.join(', ')} not as a TopoJSON topology`);
console.log(`Wrote ${written.size} topojson files from plotly.js ${version}'s ${source} to ${out}`);
