/**
 * Checks the plotly.js a built manual theme ships: the bundle that
 * `make build-manual` assembles, or the release zip's copy of it
 * (tests/release-dry-run.sh runs it on the zip). It fails unless
 *
 *   - every `_assets` folder holds at most one plotly.js chunk, and the
 *     bundle holds at least one;
 *   - each plotly.js chunk is the given version, the theme's own plotly.js;
 *   - no script in the bundle carries maplibre-gl 4 or older, or mapbox-gl,
 *     the map libraries of plotly.js 2, which jupyterlab-plotly would bring
 *     in if vite.config.ts did not alias it out.
 *
 * A chunk is plotly.js's when it has `js-plotly-plot`, the class plotly.js
 * gives every chart. Its version is its `version` module's string,
 * `exports.version = "4.3.1"`, kept as a string by the minifier. maplibre-gl
 * is found by the licence URL it bundles, `maplibre-gl-js/blob/v<version>/`,
 * or by its bundled package.json; mapbox-gl by its API host,
 * `api.mapbox.com`, or the `mapboxgl-` class prefix of its controls.
 *
 * Usage: node tests/plotly-bundle.mjs <bundle_dir> <plotly.js_version>
 */
import { readdirSync, readFileSync } from 'node:fs';
import { basename, join, relative } from 'node:path';

const [bundle, version] = process.argv.slice(2);
if (!bundle || !version) {
  console.error('Usage: node tests/plotly-bundle.mjs <bundle_dir> <plotly.js_version>');
  process.exit(1);
}

/** Every file under `dir`, with its path. */
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)],
  );
}

const PLOTLY = 'js-plotly-plot';
const PLOTLY_VERSION = /\.version\s*=\s*[`"']([^`"']+)[`"']/g;
const MAPLIBRE = [
  /maplibre-gl-js\/blob\/v(\d+)\./g,
  /[`"']maplibre-gl[`"'][\s\S]{0,300}?\bversion\s*:\s*[`"'](\d+)\./g,
];
const MAPBOX = ['api.mapbox.com', 'mapboxgl-'];

const errors = [];
const chunks = new Map();
for (const file of files(bundle).filter((f) => /\.m?js$/.test(f))) {
  const path = relative(bundle, file);
  const text = readFileSync(file, 'utf8');
  if (text.includes(PLOTLY)) {
    const folder = relative(bundle, join(file, '..'));
    chunks.set(folder, [...(chunks.get(folder) ?? []), basename(file)]);
    const versions = [...new Set([...text.matchAll(PLOTLY_VERSION)].map((m) => m[1]))];
    if (!versions.includes(version)) {
      errors.push(`${path} is plotly.js ${versions.join(', ') || 'of no version found'}, not ${version}`);
    }
  }
  const maplibre = new Set(MAPLIBRE.flatMap((re) => [...text.matchAll(re)].map((m) => Number(m[1]))));
  for (const major of maplibre) if (major <= 4) errors.push(`${path} carries maplibre-gl ${major}`);
  for (const marker of MAPBOX) if (text.includes(marker)) errors.push(`${path} carries mapbox-gl (${marker})`);
}
if (chunks.size === 0) errors.push(`no plotly.js chunk in ${bundle}`);
for (const [folder, names] of chunks) {
  if (names.length > 1) errors.push(`${folder} holds ${names.length} plotly.js chunks: ${names.join(', ')}`);
}

if (errors.length > 0) {
  for (const error of errors) console.error(`plotly bundle: FAIL: ${error}`);
  process.exit(1);
}
for (const [folder, [name]] of chunks) console.log(`plotly bundle: ok: ${folder}/${name} is plotly.js ${version}`);
console.log('plotly bundle: ok: no maplibre-gl 4 or older, and no mapbox-gl');
