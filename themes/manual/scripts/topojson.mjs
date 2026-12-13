/**
 * Copies plotly.js's topojson files, the maps a geographic Plotly chart
 * draws its land, coasts and borders from, into the theme's public folder,
 * so a site serves them itself (npm run build:topojson, before every build).
 * app/outputs.ts points a chart's `topojsonURL` at them; plotly.js's own
 * default is https://cdn.plot.ly/. They are plotly.js's, under its MIT
 * licence, made from Natural Earth's public-domain data.
 *
 * It fails when plotly.js does not resolve or ships no topojson file, so a
 * release never goes out without them.
 *
 * Usage: node scripts/topojson.mjs <output_dir>
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const out = process.argv[2];
if (!out) {
  console.error('Usage: node scripts/topojson.mjs <output_dir>');
  process.exit(1);
}

const require = createRequire(import.meta.url);
let from;
try {
  from = join(dirname(require.resolve('plotly.js/package.json')), 'dist', 'topojson');
} catch {
  console.error('topojson: plotly.js does not resolve; run npm ci');
  process.exit(1);
}
const files = existsSync(from) ? readdirSync(from).filter((f) => f.endsWith('.json')) : [];
if (files.length === 0) {
  console.error(`topojson: no topojson files in ${from}`);
  process.exit(1);
}
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const file of files) copyFileSync(join(from, file), join(out, file));
console.log(`Copied ${files.length} topojson files from plotly.js to ${out}`);
