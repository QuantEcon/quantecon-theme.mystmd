/**
 * A notebook cell's outputs: who draws each one (app/outputs.ts), the parts
 * of an output the manual draws itself, the outputs' ANSI palette in
 * styles/outputs.css against tests/output-colours.ts, and the renderers
 * and the execution scope the theme registers for them. Requires Node 22.18+
 * or 23.6+ (type stripping).
 *
 * The outputs are as mystmd 1.15 stores them in an `output` node's
 * `jupyter_data`: each MIME type's content inline, as one string (a Plotly
 * figure's JSON too), or in a file named by `path`. The fixture's notebook,
 * tests/fixture/elements/outputs.ipynb, is read in that shape.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  PLOTLY_HEIGHT,
  PLOTLY_MIME,
  SHARED_MIME_TYPES,
  isPlotlyHtml,
  planOutput,
  plotlyFigure,
  plotlyFigureFromHtml,
  plotlyHeight,
  showsNothing,
  storedContent,
  svgDataUrl,
  textOf,
  withoutScripts,
} from '../../app/outputs.ts';
import { ANSI_COLOURS } from '../output-colours.ts';

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

/** An output with its MIME types' content inline, as mystmd stores it. */
const display = (bundle, type = 'display_data') => ({
  output_type: type,
  metadata: {},
  data: Object.fromEntries(Object.entries(bundle).map(([mime, content]) => [mime, { content_type: mime, content }])),
});

/** The fixture notebook's outputs, cell by cell, in mystmd's shape. */
const NOTEBOOK = JSON.parse(read('tests/fixture/elements/outputs.ipynb'));
const CELLS = NOTEBOOK.cells
  .filter((cell) => cell.cell_type === 'code')
  .map((cell) => ({
    source: [].concat(cell.source).join(''),
    outputs: cell.outputs.map((output) => {
      if (!output.data) {
        const { text, traceback, ...rest } = output;
        return {
          ...rest,
          ...(text ? { text: [].concat(text).join('') } : {}),
          ...(traceback ? { traceback } : {}),
        };
      }
      const data = Object.fromEntries(
        Object.entries(output.data).map(([mime, value]) => [
          mime,
          {
            content_type: mime,
            content:
              typeof value === 'object' && !Array.isArray(value) ? JSON.stringify(value) : [].concat(value).join(''),
          },
        ]),
      );
      return { ...output, data };
    }),
  }));
const cellWith = (fragment) => CELLS.find((cell) => cell.source.includes(fragment));

test('a stream is drawn as a stream, and one on stderr as stderr; an error as an error', () => {
  assert.deepEqual(planOutput({ output_type: 'stream', name: 'stdout', text: 'a\n' }), { kind: 'stream' });
  assert.deepEqual(planOutput({ output_type: 'stream', name: 'stderr', text: 'a\n' }), { kind: 'stderr' });
  assert.deepEqual(planOutput({ output_type: 'error', ename: 'E', evalue: '', traceback: [] }), {
    kind: 'error',
  });
});

test('of a result or display, Plotly wins, then HTML, then SVG, then a raster image, then plain text', () => {
  const png = { content_type: 'image/png', path: '/a.png', hash: 'a' };
  assert.equal(planOutput(display({ [PLOTLY_MIME]: '{}', 'text/html': '<p>x</p>' })).kind, 'plotly');
  assert.equal(planOutput(display({ 'text/html': '<table></table>', 'text/plain': 'x' })).kind, 'html');
  const svg = planOutput(display({ 'image/svg+xml': '<svg/>', 'text/plain': '<Figure>' }));
  assert.equal(svg.kind, 'svg');
  assert.equal(svg.alt, '<Figure>');
  const image = planOutput({
    output_type: 'display_data',
    data: { 'image/png': png, 'text/plain': { content: 'x' } },
  });
  assert.equal(image.kind, 'image');
  assert.deepEqual(Object.keys(image.data).sort(), ['image/png', 'text/plain']);
  const text = planOutput(display({ 'text/plain': '24' }, 'execute_result'));
  assert.equal(text.kind, 'text');
});

test('the shared renderer is only ever given MIME types it draws as plain HTML, never thebe-core', () => {
  const bundles = [
    { 'text/latex': '$x$', 'text/plain': 'x' },
    { 'text/markdown': '**x**', 'text/plain': 'x' },
    { 'application/vnd.jupyter.widget-view+json': '{"model_id":"a"}', 'text/plain': 'IntSlider(value=1)' },
    { 'application/json': '{"a":1}', 'text/plain': "{'a': 1}" },
    { 'image/png': 'iVBORw0KGgo=', 'text/plain': '<Figure>' },
  ];
  for (const bundle of bundles) {
    const plan = planOutput(display(bundle));
    assert.ok(plan.kind === 'text' || plan.kind === 'image', `${Object.keys(bundle)}: ${plan.kind}`);
    for (const mime of Object.keys(plan.data))
      assert.ok(SHARED_MIME_TYPES.includes(mime), `${mime} reaches the shared renderer`);
  }
  // Nothing it can draw: drawn as nothing.
  assert.deepEqual(planOutput(display({ 'application/javascript': 'alert(1)' })), { kind: 'none' });
  assert.deepEqual(planOutput(display({})), { kind: 'none' });
});

test('an output the shared renderer cannot read is left to it, to report', () => {
  for (const output of [undefined, null, 'text', {}, { output_type: 'unknown' }]) {
    assert.deepEqual(planOutput(output), { kind: 'invalid' }, JSON.stringify(output));
  }
});

test("the fixture notebook's outputs are each drawn as the kind its page shows", () => {
  const kinds = CELLS.flatMap((cell) => cell.outputs.map((output) => planOutput(output).kind));
  assert.deepEqual(kinds, [
    'text',
    'stream',
    'stderr',
    'stream',
    'error',
    'image',
    'svg',
    'html',
    'plotly',
    'html',
    'html',
  ]);
});

test('textOf: inline text as it is, lines joined, JSON as JSON, else nothing', () => {
  assert.equal(textOf({ content: 'a' }), 'a');
  assert.equal(textOf({ content: ['a\n', 'b'] }), 'a\nb');
  assert.equal(textOf({ content: { a: 1 } }), '{"a":1}');
  assert.equal(textOf({ path: '/a.html' }), undefined);
  assert.equal(textOf(undefined), undefined);
});

test('withoutScripts: every script element goes, and nothing else', () => {
  assert.equal(withoutScripts('<p>a</p><script>alert(1)</script><p>b</p>'), '<p>a</p><p>b</p>');
  assert.equal(
    withoutScripts(
      '<SCRIPT type="module">import "x"</SCRIPT >a<script src="https://cdn.plot.ly/p.js" charset="utf-8"></script>b',
    ),
    'ab',
  );
  assert.equal(withoutScripts('<p>a</p><script>never closed <p>b</p>'), '<p>a</p>');
  assert.equal(withoutScripts('<noscript>n</noscript><p>scripts</p>'), '<noscript>n</noscript><p>scripts</p>');
  const table = cellWith('pd.DataFrame').outputs[0].data['text/html'].content;
  assert.equal(withoutScripts(table), table);
});

test('showsNothing: HTML that is only scripts, styles and empty wrappers', () => {
  const [init, chart] = cellWith('notebook_connected').outputs.map((o) => o.data['text/html'].content);
  assert.equal(showsNothing(init), true, "Plotly's output that loads its library");
  // A chart's HTML is an empty div once its scripts are gone: Output.tsx draws
  // it as a chart before it asks whether it shows anything.
  assert.equal(showsNothing(chart), true);
  assert.ok(plotlyFigureFromHtml(chart));
  assert.equal(isPlotlyHtml(chart), true);
  assert.equal(isPlotlyHtml(init), false);
  assert.equal(isPlotlyHtml(cellWith('pd.DataFrame').outputs[0].data['text/html'].content), false);
  assert.equal(showsNothing(''), true);
  assert.equal(showsNothing('<div> <style>.a{}</style><!-- x --><br></div>'), true);
  assert.equal(showsNothing('<div>text</div>'), false);
  assert.equal(showsNothing('<img src="a.png">'), false);
  assert.equal(showsNothing(cellWith('pd.DataFrame').outputs[0].data['text/html'].content), false);
});

test("a Plotly chart's HTML gives the same figure as Plotly's own output", () => {
  const json = plotlyFigure(cellWith('fig.show()').outputs[0].data[PLOTLY_MIME].content);
  const html = cellWith('notebook_connected').outputs[1].data['text/html'].content;
  const figure = plotlyFigureFromHtml(html);
  assert.ok(json && figure);
  assert.ok(figure.data.length > 0);
  assert.deepEqual(figure.data, json.data);
  assert.deepEqual(figure.layout, json.layout);
  assert.equal(figure.config.responsive, true);
  assert.equal(figure.frames, undefined);
  // The div Plotly writes for the chart is 525px tall; its JSON sets none.
  assert.equal(plotlyHeight(figure, html), 525);
  assert.equal(plotlyHeight(json), PLOTLY_HEIGHT);
});

test("a Plotly chart's HTML: arguments with strings, nesting and frames; anything else gives no figure", () => {
  const call = (args, rest = '') =>
    `<div id="p" class="plotly-graph-div" style="height:300px; width:100%;"></div><script>if (document.getElementById("p")) { Plotly.newPlot( "p", ${args} )${rest} };</script>`;
  const tricky = '[{"name":"a, b ] } \\" ok","y":[1,2]}], {"title":{"text":"{x}"},"height":200}, {"responsive": true}';
  const figure = plotlyFigureFromHtml(
    call(tricky, '.then(function(){Plotly.addFrames(\'p\', [{"name":"f1","data":[]}]);})'),
  );
  assert.deepEqual(figure.data, [{ name: 'a, b ] } " ok', y: [1, 2] }]);
  assert.deepEqual(figure.layout, { title: { text: '{x}' }, height: 200 });
  assert.deepEqual(figure.frames, [{ name: 'f1', data: [] }]);
  assert.equal(plotlyHeight(figure, call(tricky)), 200, "the layout's own height wins");
  assert.equal(plotlyHeight({ data: [], layout: {}, config: {} }, call(tricky)), 300);
  for (const html of [
    '<table></table>',
    // Too few arguments, traces that are not a list, a list never closed, and JavaScript that is not JSON.
    call('[], {}'),
    call('{}, {}, {}'),
    call('[{"a": 1}, {}, {}'),
    call('[], {"a": undefined}, {}'),
  ]) {
    assert.equal(plotlyFigureFromHtml(html), null, html.slice(0, 120));
  }
});

test("Plotly's own output: its JSON, as text or an object", () => {
  assert.deepEqual(plotlyFigure('{"data":[{"y":[1]}],"layout":{"height":300}}'), {
    data: [{ y: [1] }],
    layout: { height: 300 },
    config: {},
  });
  assert.deepEqual(plotlyFigure({ data: [], frames: [{}] }), {
    data: [],
    layout: {},
    config: {},
    frames: [{}],
  });
  for (const content of ['not json', '{"layout":{}}', '[]', null, undefined]) {
    assert.equal(plotlyFigure(content), null, String(content));
  }
});

test("storedContent: an older mystmd's JSON wrapper is unwrapped, anything else is the content", () => {
  assert.equal(storedContent('{"content":"<p>a</p>","content_type":"text/html"}', '/a.json'), '<p>a</p>');
  assert.equal(storedContent('{"data":[],"layout":{}}', '/a.json'), '{"data":[],"layout":{}}');
  assert.equal(
    storedContent('{"content":"x","content_type":"text/html"}', '/a.html'),
    '{"content":"x","content_type":"text/html"}',
  );
  assert.equal(storedContent('not json', '/a.json'), 'not json');
});

test('svgDataUrl: an SVG as a data URL that gives it back', () => {
  const svg = cellWith('figure_formats').outputs[0].data['image/svg+xml'].content;
  const url = svgDataUrl(svg);
  assert.ok(url.startsWith('data:image/svg+xml;charset=utf-8,'));
  assert.equal(decodeURIComponent(url.slice(url.indexOf(',') + 1)), svg.trim());
  assert.ok(!/[<>"#\s]/.test(url.slice(url.indexOf(','))), 'nothing in it needs escaping in an attribute');
});

test("styles/outputs.css's ANSI palette is ANSI_COLOURS, each colour a token", () => {
  const css = read('styles/outputs.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const declared = Object.fromEntries(
    [...css.matchAll(/--ansi-([\w-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]),
  );
  assert.deepEqual(
    declared,
    Object.fromEntries(Object.entries(ANSI_COLOURS).map(([name, token]) => [name, `var(--qm-${token})`])),
  );
});

test("the theme registers the shared output renderers, under its own, and none of live compute's", () => {
  const rootTsx = read('app/root.tsx');
  assert.match(rootTsx, /import \{ OUTPUT_RENDERERS \} from '@myst-theme\/jupyter';/);
  assert.match(rootTsx, /mergeRenderers\(\[defaultRenderers, OUTPUT_RENDERERS, MANUAL_RENDERERS\]\)/);
  const renderers = read('app/renderers.tsx');
  assert.match(renderers, /^\s+output: Output,$/m);
  assert.match(
    renderers,
    /^\s+block: \{ 'block\[kind=notebook-code\],block\[kind=notebook-content\]': NotebookCell \},$/m,
  );
  // No notebook-block renderers (their run and clear buttons), no Thebe, no compute options.
  for (const path of [
    'app/root.tsx',
    'app/renderers.tsx',
    'app/components/ManualPage.tsx',
    'app/components/Output.tsx',
  ]) {
    assert.doesNotMatch(
      read(path),
      /^import [^;]*\b(?:JUPYTER_RENDERERS|NOTEBOOK_BLOCK_RENDERERS|ThebeLoaderAndServer|ComputeOptionsProvider)\b/m,
      path,
    );
  }
});

test("a page's article is inside an execution scope with compute off, and thebe-core is not bundled", () => {
  const page = read('app/components/ManualPage.tsx');
  assert.match(page, /<BusyScopeProvider>\s*<ExecuteScopeProvider enable=\{false\} contents=\{page\}>/);
  assert.match(
    read('vite.config.ts'),
    /alias: \[\{ find: \/\^thebe-core\$\/, replacement: fileURLToPath\(new URL\('\.\/app\/thebe-core\.ts'/,
  );
  assert.match(read('app/thebe-core.ts'), /^export \{\};$/m);
});
