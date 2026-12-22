/**
 * Guards `patches/jupyterlab-plotly+5.24.1.patch`, which the lecture and book
 * themes need to draw a notebook's Plotly outputs (#471). It reads the
 * *patched* renderer out of `node_modules`, so it fails if the patch stops
 * applying (`npm ci` runs patch-package via `postinstall`).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const renderer = readFileSync(
  new URL('../../../../node_modules/jupyterlab-plotly/lib/plotly-renderer.js', import.meta.url),
  'utf8',
);

test('the renderer takes the default export of plotly.js/dist/plotly', () => {
  assert.match(renderer, /RenderedPlotly\.Plotly = RenderedPlotly\.Plotly\.default;/);
});

test("plotly.js 4's send-to-cloud button is off unless a figure's config turns it on", () => {
  assert.match(
    renderer,
    /Plotly\.react\(this\.node, data, layout, Object\.assign\(\{ showSendToCloud: false \}, config\)\)/,
  );
});
