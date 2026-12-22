/**
 * A notebook cell's outputs: who draws each one (app/outputs.ts), what the
 * page loader prepares for HTML and Plotly outputs (prepareOutputs), the
 * sanitiser for an output's HTML (app/outputHtml.server.ts), a chart's
 * config and name, the outputs' ANSI palette in styles/outputs.css against
 * tests/output-colours.ts, and the renderers, loaders and execution scope
 * the theme registers for them. Requires Node 22.18+ or 23.6+ (type
 * stripping).
 *
 * The outputs are as mystmd 1.15 stores them in an `output` node's
 * `jupyter_data`: each MIME type's content inline, as one string (a Plotly
 * figure's JSON too), or in a file named by `path`. The fixture's notebook,
 * tests/fixture/elements/outputs.ipynb, is read in that shape.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  OUTPUT_FIELD,
  OUTPUT_MAX_BYTES,
  PLOTLY_HEIGHT,
  PLOTLY_MIME,
  SHARED_MIME_TYPES,
  TEXT_MAX_BYTES,
  REMOVED_TRACE_TYPES,
  TOPOJSON_DIR,
  altText,
  chartConfig,
  chartLayout,
  imageSrc,
  isBareRepr,
  isPlotlyHtml,
  planOutput,
  plainText,
  plotlyFigure,
  plotlyFigureFromHtml,
  plotlyHeight,
  plotlyTitle,
  prepareOutputs,
  preparedOutput,
  showsNothing,
  storedContent,
  storedUrl,
  svgDataUrl,
  textOf,
} from '../../app/outputs.ts';
import { sanitizeOutputHtml, sanitizeStyle } from '../../app/outputHtml.server.ts';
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
const TABLE = cellWith('pd.DataFrame').outputs[0].data['text/html'].content;
const [LOADER, CHART] = cellWith('notebook_connected').outputs.map((o) => o.data['text/html'].content);
const FIGURE = cellWith('fig.show()').outputs[0].data[PLOTLY_MIME].content;

// ---------- who draws what ----------

test('a stream is drawn as a stream, and one on stderr as stderr; an error as an error', () => {
  assert.deepEqual(planOutput({ output_type: 'stream', name: 'stdout', text: 'a\n' }), { kind: 'stream' });
  assert.deepEqual(planOutput({ output_type: 'stream', name: 'stderr', text: 'a\n' }), { kind: 'stderr' });
  assert.deepEqual(planOutput({ output_type: 'error', ename: 'E', evalue: '', traceback: [] }), { kind: 'error' });
});

test('of a result or display, Plotly wins, then HTML, then SVG, then a raster image, then plain text', () => {
  const png = { content_type: 'image/png', path: '/a.png', hash: 'a' };
  assert.equal(planOutput(display({ [PLOTLY_MIME]: '{}', 'text/html': '<p>x</p>' })).kind, 'plotly');
  assert.equal(planOutput(display({ 'text/html': '<table></table>', 'image/svg+xml': '<svg/>' })).kind, 'html');
  const svg = planOutput(display({ 'image/svg+xml': '<svg/>', 'image/png': 'AA==', 'text/plain': 'A bar chart' }));
  assert.equal(svg.kind, 'svg');
  assert.equal(svg.alt, 'A bar chart');
  const image = planOutput({ output_type: 'display_data', data: { 'image/png': png, 'text/plain': { content: 'x' } } });
  assert.deepEqual(image, { kind: 'image', entry: png, type: 'image/png', alt: 'x' });
  const text = planOutput(display({ 'text/plain': '24' }, 'execute_result'));
  assert.deepEqual(text, { kind: 'text', data: { 'text/plain': { content_type: 'text/plain', content: '24' } } });
});

test('the shared renderer is only ever given plain text, never a type it draws with thebe-core', () => {
  const bundles = [
    { 'text/latex': '$x$', 'text/plain': 'x' },
    { 'text/markdown': '**x**', 'text/plain': 'x' },
    { 'application/vnd.jupyter.widget-view+json': '{"model_id":"a"}', 'text/plain': 'IntSlider(value=1)' },
    { 'application/json': '{"a":1}', 'text/plain': "{'a': 1}" },
  ];
  for (const bundle of bundles) {
    const plan = planOutput(display(bundle));
    assert.equal(plan.kind, 'text', Object.keys(bundle).join());
    assert.deepEqual(Object.keys(plan.data), ['text/plain']);
    assert.ok(SHARED_MIME_TYPES.includes('text/plain'));
  }
  // Nothing it can draw, or only a bare repr: drawn as nothing.
  assert.deepEqual(planOutput(display({ 'application/javascript': 'alert(1)' })), { kind: 'none' });
  assert.deepEqual(planOutput(display({ 'text/latex': '$x$', 'text/plain': '<IPython.core.display.Latex object>' })), {
    kind: 'none',
  });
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
    'plotly',
  ]);
});

// ---------- plain text and alt text ----------

test("a bare repr (`<Figure size …>`, `<… object>`) is no image's alt text and no output's text", () => {
  for (const repr of [
    '<Figure size 800x300 with 1 Axes>',
    '<IPython.core.display.HTML object>',
    '<matplotlib.axes._axes.Axes at 0x7f3a2c1d0e50>',
    '  <Figure size 400x300 with 1 Axes>\n',
  ]) {
    assert.equal(isBareRepr(repr), true, repr);
    assert.equal(altText(repr), '', repr);
    assert.equal(plainText({ 'text/plain': { content: repr } }), null, repr);
  }
  for (const text of ['alt.Chart(...)', '24', '<b>bold</b>', 'Weekly reviews <by language>', '<a>\n<b>']) {
    assert.equal(isBareRepr(text), false, text);
  }
  assert.equal(altText(' Lectures reviewed by week '), 'Lectures reviewed by week');
  assert.equal(altText(undefined), '');
  assert.equal(plainText({ 'text/plain': { content: 'alt.Chart(...)' } })['text/plain'].content, 'alt.Chart(...)');
  assert.equal(plainText({ 'text/html': { content: '<p>x</p>' } }), null);
  assert.equal(plainText(undefined), null);
  // The fixture's figures: their plain text is matplotlib's repr, so their alt text is empty.
  for (const fragment of ['plt.subplots(figsize=(8, 3))', 'figure_formats']) {
    assert.equal(planOutput(cellWith(fragment).outputs[0]).alt, '', fragment);
  }
});

test('textOf: inline text as it is, lines joined, JSON as JSON, else nothing', () => {
  assert.equal(textOf({ content: 'a' }), 'a');
  assert.equal(textOf({ content: ['a\n', 'b'] }), 'a\nb');
  assert.equal(textOf({ content: { a: 1 } }), '{"a":1}');
  assert.equal(textOf({ path: '/a.html' }), undefined);
  assert.equal(textOf(undefined), undefined);
});

test("imageSrc: an image's file, else its inline content as a data URL", () => {
  assert.equal(imageSrc({ path: '/_public/a.png', content: 'AA==' }, 'image/png'), '/_public/a.png');
  assert.equal(imageSrc({ content: 'iVBO\nRw0K' }, 'image/png'), 'data:image/png;base64,iVBORw0K');
  assert.match(imageSrc({ content: '<svg/>' }, 'image/svg+xml'), /^data:image\/svg\+xml;charset=utf-8,/);
  assert.equal(imageSrc({}, 'image/png'), undefined);
});

test('svgDataUrl: an SVG as a data URL that gives it back', () => {
  const svg = cellWith('figure_formats').outputs[0].data['image/svg+xml'].content;
  const url = svgDataUrl(svg);
  assert.ok(url.startsWith('data:image/svg+xml;charset=utf-8,'));
  assert.equal(decodeURIComponent(url.slice(url.indexOf(',') + 1)), svg.trim());
  assert.ok(!/[<>"#\s]/.test(url.slice(url.indexOf(','))), 'nothing in it needs escaping in an attribute');
});

test('showsNothing: HTML with no text and no element but a bare div, span, paragraph, break or canvas', () => {
  assert.equal(showsNothing(LOADER), true, "Plotly's output that loads its library");
  // A chart's HTML is an empty div without its script: the loader reads it as a chart first.
  assert.equal(showsNothing(CHART), true);
  assert.equal(showsNothing(''), true);
  assert.equal(showsNothing('<div> <style>.a{}</style><!-- x --><br><canvas></canvas></div>'), true);
  assert.equal(showsNothing('<div id="vis"></div><script>vegaEmbed("#vis", spec)</script>'), true, 'Altair');
  assert.equal(showsNothing('<div>text</div>'), false);
  assert.equal(showsNothing('<img src="a.png">'), false);
  assert.equal(showsNothing(TABLE), false);
});

// ---------- the sanitiser ----------

/** The element names in serialised HTML, in order, opening and closing (`p`, `/p`). */
const tags = (html) =>
  [...html.matchAll(/<(\/?)([a-z][a-z0-9]*)/gi)].map(([, close, name]) => close + name.toLowerCase());
const VOID = new Set(['br', 'hr', 'img', 'col', 'source', 'track', 'wbr', 'area']);

/** True when every element that is not void is closed, in order. */
function balanced(html) {
  const stack = [];
  for (const tag of tags(html)) {
    if (tag.startsWith('/')) {
      if (stack.pop() !== tag.slice(1)) return false;
    } else if (!VOID.has(tag)) stack.push(tag);
  }
  return stack.length === 0;
}

test('the sanitiser removes every element that runs a script, loads a page or styles the page', () => {
  for (const [html, kept] of [
    ['<script>alert(1)</script><p>a</p>', '<p>a</p>'],
    ['<SCRIPT type="module">import "https://cdn.plot.ly/plotly.min"</SCRIPT>a', 'a'],
    ['<style>@import url(https://example.com/x.css); p { color: red }</style><p>a</p>', '<p>a</p>'],
    ['<link rel="stylesheet" href="https://example.com/x.css"><p>a</p>', '<p>a</p>'],
    ['<base href="https://example.com/"><p>a</p>', '<p>a</p>'],
    ['<meta http-equiv="refresh" content="0; url=https://example.com/"><p>a</p>', '<p>a</p>'],
    ['<iframe src="https://www.youtube.com/embed/x" width="560"></iframe><p>a</p>', '<p>a</p>'],
    ['<iframe srcdoc="<script>alert(1)</script><p>folium</p>"></iframe>a', 'a'],
    ['<frameset><frame src="https://example.com/"></frameset>a', 'a'],
    ['<object data="https://example.com/x.swf"><param name="x"></object>a', 'a'],
    ['<embed src="https://example.com/x.swf">a', 'a'],
    ['<svg onload="alert(1)"><circle r="1"/></svg>a', 'a'],
    ['<math><mi>x</mi></math>', 'x'],
    [
      '<form action="https://example.com/"><input name="q"><button formaction="https://example.com/">Go</button></form>',
      'Go',
    ],
    ['<title>Report</title><p>a</p>', '<p>a</p>'],
  ]) {
    assert.equal(sanitizeOutputHtml(html), kept, html);
  }
});

test('the sanitiser removes every event handler, srcdoc, id and name', () => {
  const out = sanitizeOutputHtml(
    '<img src="a.png" onerror="alert(1)" ONLOAD="x()"><p id="p1" name="p" onclick="x()" onmouseover="x()" srcdoc="<b>">a</p>' +
      '<details ontoggle="x()" open><summary>s</summary>b</details><a href="#" onfocus="x()" ping="https://example.com/">c</a>',
  );
  assert.doesNotMatch(out, /\son\w+=/i);
  assert.doesNotMatch(out, /srcdoc|\bid=|\bname=|ping=/i);
  assert.equal(out, '<img src="a.png" /><p>a</p><details open><summary>s</summary>b</details><a href="#">c</a>');
  // A map keeps its name, which an image's `usemap` names.
  assert.equal(
    sanitizeOutputHtml('<map name="m"><area href="https://example.com/" coords="0,0,1,1"></map>'),
    '<map name="m"><area href="https://example.com/" coords="0,0,1,1" /></map>',
  );
});

test('the sanitiser keeps http, https, mailto and relative URLs, never javascript:, and data: only for an image', () => {
  for (const href of [
    'javascript:alert(1)',
    ' JaVaScRiPt:alert(1)',
    'jav&#x09;ascript:alert(1)',
    'java\nscript:alert(1)',
    'vbscript:x',
    'data:text/html,<script>alert(1)</script>',
    'file:///etc/passwd',
  ]) {
    assert.equal(sanitizeOutputHtml(`<a href="${href}">x</a>`), '<a>x</a>', href);
  }
  for (const href of [
    'https://quantecon.org/',
    'http://example.com/a',
    'mailto:a@b.org',
    '../other/',
    '#top',
    '//example.com/x',
  ]) {
    assert.equal(sanitizeOutputHtml(`<a href="${href}">x</a>`), `<a href="${href}">x</a>`, href);
  }
  assert.equal(
    sanitizeOutputHtml('<img src="data:image/png;base64,AA==">'),
    '<img src="data:image/png;base64,AA==" />',
  );
  assert.equal(
    sanitizeOutputHtml('<img src="data:image/svg+xml,%3Csvg%2F%3E">'),
    '<img src="data:image/svg+xml,%3Csvg%2F%3E" />',
  );
  assert.equal(sanitizeOutputHtml('<img src="data:text/html,x">'), '<img />');
  assert.equal(sanitizeOutputHtml('<img src="javascript:alert(1)">'), '<img />');
  assert.equal(
    sanitizeOutputHtml('<video src="data:video/mp4,AA" poster="javascript:x()">v</video>'),
    '<video>v</video>',
  );
  assert.equal(
    sanitizeOutputHtml('<img srcset="https://a.org/x.png 1x, javascript:alert(1) 2x">'),
    '<img srcset="https://a.org/x.png 1x" />',
  );
  assert.equal(sanitizeOutputHtml('<img srcset="data:text/html,x 1x">'), '<img />');
  assert.equal(sanitizeOutputHtml('<blockquote cite="javascript:x()">q</blockquote>'), '<blockquote>q</blockquote>');
});

test("the sanitiser keeps an image, audio or video another site serves, as the output's author named it", () => {
  for (const html of [
    '<img src="https://upload.wikimedia.org/a.png" alt="A" width="200" />',
    '<img srcset="https://a.org/x.png 1x, https://a.org/x2.png 2x" />',
    '<video src="https://a.org/v.mp4" controls poster="https://a.org/p.png">v</video>',
    '<audio src="https://a.org/a.mp3" controls>a</audio>',
    '<picture><source srcset="https://a.org/x.webp" type="image/webp" /><img src="https://a.org/x.png" /></picture>',
  ]) {
    assert.equal(sanitizeOutputHtml(html), html, html);
  }
  // But not one a style names.
  assert.equal(sanitizeOutputHtml('<div style="background-image: url(https://a.org/x.png)">a</div>'), '<div>a</div>');
});

test('the sanitiser keeps safe style declarations and removes url(), image functions, escapes, @ and fixed positions', () => {
  assert.equal(sanitizeStyle('text-align: right;'), 'text-align: right');
  assert.equal(
    sanitizeStyle(
      'color: rgb(10 20 30); background: linear-gradient(red, blue); width: calc(100% - 2px); transform: rotate(3deg)',
    ),
    'color: rgb(10 20 30); background: linear-gradient(red, blue); width: calc(100% - 2px); transform: rotate(3deg)',
  );
  for (const style of [
    'background: url(https://a.org/x.png)',
    'background:URL("https://a.org/x.png")',
    'background-image: image-set("a.png" 1x)',
    'background: cross-fade(url(a.png), url(b.png))',
    'list-style: src(a.png)',
    'background: u\\72l(https://a.org/x.png)',
    'background: ur/**/l(https://a.org/x.png)',
    'width: expression(alert(1))',
    'background: var(--page-image)',
    '--a: red',
    'behavior: url(x.htc)',
    '-moz-binding: url(x.xml#x)',
    'font-family: @import',
    'position: fixed',
    'position:sticky',
    'not a declaration',
    'color: red (x)',
  ]) {
    assert.equal(sanitizeStyle(style), undefined, style);
  }
  assert.equal(sanitizeStyle('position: fixed; color: red; top: 0'), 'color: red; top: 0');
  assert.equal(
    sanitizeOutputHtml('<tr style="text-align: right; background: url(https://a.org/t.png)"><td>1</td></tr>'),
    '<tr style="text-align:right"><td>1</td></tr>',
  );
});

test('the sanitiser serialises well-formed HTML: attributes quoted and escaped, every element closed', () => {
  // A quote inside an attribute stays inside it: the page after it is intact.
  assert.equal(
    sanitizeOutputHtml('<p title="<script>">a</p><p>after</p>'),
    '<p title="&lt;script&gt;">a</p><p>after</p>',
  );
  assert.equal(sanitizeOutputHtml(`<p title='a "b" c'>x</p>`), '<p title="a &quot;b&quot; c">x</p>');
  assert.equal(sanitizeOutputHtml('<p title=a>b</p>'), '<p title="a">b</p>');
  // An element left open is closed at the end of the output, so it reaches no later block.
  for (const html of [
    '<b>bold',
    '<b>open bold<p>para',
    '<b><i>x</b>y</i>z',
    '<div><span>a</div>b',
    '<table><tr><td>1</td>',
    '</div></div></div><p>closes nothing of the page</p>',
    '<p>a</p></span></td></tr></table>',
  ]) {
    const out = sanitizeOutputHtml(html);
    assert.ok(balanced(out), `${html} → ${out}`);
  }
  assert.equal(sanitizeOutputHtml('<b>bold'), '<b>bold</b>');
  assert.equal(sanitizeOutputHtml('</div></div><p>x</p>'), '<p>x</p>');
  // Text is escaped: `<` in text never starts an element.
  assert.equal(sanitizeOutputHtml('a &lt;script&gt; b & c'), 'a &lt;script&gt; b &amp; c');
});

test('the sanitiser keeps a pandas table as pandas writes it, less its style sheet and ids', () => {
  const out = sanitizeOutputHtml(TABLE);
  assert.ok(balanced(out));
  assert.doesNotMatch(out, /<style|scoped|\.dataframe/);
  assert.match(out, /<table border="1" class="dataframe">/);
  assert.match(out, /<tr style="text-align:right">/);
  assert.equal(tags(out).filter((t) => t === 'td').length, 15);
  assert.equal(tags(out).filter((t) => t === 'th').length, 9);
});

test('a link that opens a new tab has no hold on the page; any other target is dropped', () => {
  assert.equal(
    sanitizeOutputHtml('<a href="https://a.org/" target="_blank" rel="opener">x</a>'),
    '<a href="https://a.org/" rel="noopener noreferrer" target="_blank">x</a>',
  );
  assert.equal(sanitizeOutputHtml('<a href="https://a.org/" target="_top">x</a>'), '<a href="https://a.org/">x</a>');
});

// ---------- Plotly ----------

test("a Plotly chart's HTML gives the same figure as Plotly's own output", () => {
  const json = plotlyFigure(cellWith('fig.show()').outputs[0].data[PLOTLY_MIME].content);
  const figure = plotlyFigureFromHtml(CHART);
  assert.ok(json && figure);
  assert.ok(figure.data.length > 0);
  assert.deepEqual(figure.data, json.data);
  assert.deepEqual(figure.layout, json.layout);
  assert.equal(figure.config.responsive, true);
  assert.equal(figure.frames, undefined);
  assert.equal(isPlotlyHtml(CHART), true);
  assert.equal(isPlotlyHtml(LOADER), false);
  assert.equal(isPlotlyHtml(TABLE), false);
  // The div Plotly writes for the chart is 525px tall; its JSON sets none.
  assert.equal(plotlyHeight(figure, CHART), 525);
  assert.equal(plotlyHeight(json), PLOTLY_HEIGHT);
});

/** Plotly's HTML for a chart, with the given arguments after the id. */
const call = (args, rest = '', id = '"p"') =>
  `<div id="p" class="plotly-graph-div" style="height:300px; width:100%;"></div><script>if (document.getElementById("p")) { Plotly.newPlot( ${id}, ${args} )${rest} };</script>`;

test("a Plotly chart's HTML: arguments with strings, nesting and frames", () => {
  const tricky = '[{"name":"a, b ] } \\" ok","y":[1,2]}], {"title":{"text":"{x}"},"height":200}, {"responsive": true}';
  const figure = plotlyFigureFromHtml(
    call(tricky, '.then(function(){Plotly.addFrames(\'p\', [{"name":"f1","data":[]}]);})'),
  );
  assert.deepEqual(figure.data, [{ name: 'a, b ] } " ok', y: [1, 2] }]);
  assert.deepEqual(figure.layout, { title: { text: '{x}' }, height: 200 });
  assert.deepEqual(figure.frames, [{ name: 'f1', data: [] }]);
  assert.equal(plotlyHeight(figure, call(tricky)), 200, "the layout's own height wins");
  assert.equal(plotlyHeight({ data: [], layout: {}, config: {} }, call(tricky)), 300);
  assert.ok(plotlyFigureFromHtml(call('[], {}, {}')), 'the smallest figure');
  assert.ok(plotlyFigureFromHtml(call('[], {}, {}', '', "'p'")), 'an id in single quotes');
});

test("a Plotly chart's HTML gives no figure when any argument is not what Plotly writes", () => {
  for (const [what, html] of [
    ['no call', '<table></table>'],
    ['too few arguments', call('[], {}')],
    ['an id that is not a string', call('[], {}, {}', '', '42')],
    ['an id that is an object', call('[], {}, {}', '', '{}')],
    ['traces that are not a list', call('{}, {}, {}')],
    ['a layout that is a list', call('[], [], {}')],
    ['a layout that is a string', call('[], "x", {}')],
    ['a config that is a list', call('[], {}, []')],
    ['a config that is null', call('[], {}, null')],
    ['a list never closed', call('[{"a": 1}, {}, {}')],
    ['JavaScript that is not JSON', call('[], {"a": undefined}, {}')],
  ]) {
    assert.equal(plotlyFigureFromHtml(html), null, what);
  }
});

test("Plotly's own output: its JSON, as text or an object", () => {
  assert.deepEqual(plotlyFigure('{"data":[{"y":[1]}],"layout":{"height":300}}'), {
    data: [{ y: [1] }],
    layout: { height: 300 },
    config: {},
  });
  assert.deepEqual(plotlyFigure({ data: [], frames: [{}] }), { data: [], layout: {}, config: {}, frames: [{}] });
  for (const content of ['not json', '{"layout":{}}', '[]', null, undefined]) {
    assert.equal(plotlyFigure(content), null, String(content));
  }
});

test("a chart's config: the figure's own, responsive, with its maps from the site", () => {
  const geo = plotlyFigure(cellWith('scatter_geo').outputs[0].data[PLOTLY_MIME].content);
  assert.ok(
    geo.data.some((trace) => trace.type === 'scattergeo'),
    'the fixture has a map',
  );
  assert.deepEqual(chartConfig(geo.config, ''), {
    showSendToCloud: false,
    ...geo.config,
    responsive: true,
    topojsonURL: `/${TOPOJSON_DIR}/`,
  });
  assert.equal(chartConfig({}, '/some/base').topojsonURL, '/some/base/plotly-topojson/');
  assert.equal(chartConfig({}, '/some/base/').topojsonURL, '/some/base/plotly-topojson/');
  assert.equal(chartConfig({}).topojsonURL, '/plotly-topojson/');
  // An author's own topojsonURL, Plotly's CDN included, is replaced.
  const config = chartConfig({ topojsonURL: 'https://cdn.plot.ly/', displaylogo: false, responsive: false }, '');
  assert.deepEqual(config, {
    showSendToCloud: false,
    topojsonURL: '/plotly-topojson/',
    displaylogo: false,
    responsive: true,
  });
  // The files are there to be served: scripts/topojson.mjs writes them from
  // plotly.js (tests/unit/topojson.test.mjs).
  assert.match(read('package.json'), /"build:topojson": "node scripts\/topojson\.mjs \.\/public\/plotly-topojson"/);
  assert.match(read('package.json'), /"build:pre": "npm run build:topojson && /);
  assert.match(read('package.json'), /"dev": "npm run build:topojson && /);
});

test("a chart's mode bar has no button that sends it to Plotly's servers, unless the figure asks for one", () => {
  // plotly.py's figures name https://plot.ly as their plotlyServerURL; plotly.js 4 shows the button by default.
  const geo = plotlyFigure(cellWith('scatter_geo').outputs[0].data[PLOTLY_MIME].content);
  assert.equal(geo.config.plotlyServerURL, 'https://plot.ly');
  assert.equal(chartConfig(geo.config, '').showSendToCloud, false);
  assert.equal(chartConfig({ showSendToCloud: true }, '').showSendToCloud, true);
});

test("a chart's layout: a map is framed by its own view, as plotly.js 2 and 3 frame it, not fitted to its data", () => {
  const geo = plotlyFigure(cellWith('scatter_geo').outputs[0].data[PLOTLY_MIME].content);
  const before = JSON.stringify(geo.layout);
  const layout = chartLayout(geo.layout);
  assert.equal(JSON.stringify(geo.layout), before, "the figure's own layout is not changed");
  // plotly.py's template is kept, with fitbounds: false as every geo subplot's default.
  const { template, ...rest } = layout;
  const { template: ownTemplate, ...ownRest } = geo.layout;
  assert.deepEqual(rest, ownRest);
  assert.deepEqual(template.data, ownTemplate.data);
  assert.deepEqual(template.layout, {
    ...ownTemplate.layout,
    geo: { fitbounds: false, ...ownTemplate.layout.geo },
  });
  assert.equal(layout.geo.fitbounds, undefined, "the subplot's own fitbounds is left to the figure");
  // A figure with no template gets one; a template's own fitbounds wins.
  assert.deepEqual(chartLayout({}), { template: { layout: { geo: { fitbounds: false } } } });
  assert.deepEqual(chartLayout({ template: 'plotly_white' }), { template: { layout: { geo: { fitbounds: false } } } });
  const fitted = { template: { layout: { geo: { fitbounds: 'locations', showland: true } } } };
  assert.deepEqual(chartLayout(fitted), fitted);
  const own = { geo: { fitbounds: 'geojson' }, geo2: { fitbounds: 'locations' } };
  assert.deepEqual(chartLayout(own), { ...own, template: { layout: { geo: { fitbounds: false } } } });
});

test("a chart's title, as plain text, names it", () => {
  assert.equal(
    plotlyTitle({ data: [], layout: { title: { text: 'Where the <b>reviewers</b> are' } }, config: {} }),
    'Where the reviewers are',
  );
  assert.equal(plotlyTitle({ data: [], layout: { title: 'A<br>B' }, config: {} }), 'A B');
  assert.equal(plotlyTitle({ data: [], layout: { title: { text: '  ' } }, config: {} }), undefined);
  assert.equal(plotlyTitle({ data: [], layout: {}, config: {} }), undefined);
  const geo = plotlyFigure(cellWith('scatter_geo').outputs[0].data[PLOTLY_MIME].content);
  assert.equal(plotlyTitle(geo), 'Where the reviewers are');
});

// ---------- what the loader prepares ----------

const ROOTS = { content: 'http://localhost:3100/', public: '/base/_public/' };

/** prepareOutputs' dependencies, with files served from `files` by content-server URL. */
function deps(files = {}) {
  const warnings = [];
  const reads = [];
  return {
    warnings,
    reads,
    roots: ROOTS,
    read: async (url, maxBytes) => {
      reads.push([url, maxBytes]);
      if (!(url in files)) return { ok: false, reason: 'the content server answered 404' };
      const text = files[url];
      return text.length > maxBytes ? { ok: false, reason: 'it is too large' } : { ok: true, text };
    },
    sanitize: sanitizeOutputHtml,
    warn: (message) => warnings.push(message),
  };
}

const outputNode = (jupyter_data) => ({ type: 'output', jupyter_data, children: [] });
const tree = (...nodes) => ({
  type: 'root',
  children: [{ type: 'block', children: [{ type: 'outputs', children: nodes }] }],
});

test('the loader sanitises an HTML output, and the page carries only the sanitised HTML', async () => {
  const node = outputNode(
    display({ 'text/html': '<p onclick="x()">a</p><script>alert(1)</script>', 'text/plain': 'x' }),
  );
  await prepareOutputs(tree(node), deps());
  assert.deepEqual(node[OUTPUT_FIELD], { kind: 'html', html: '<p>a</p>' });
  assert.deepEqual(node.jupyter_data.data['text/html'], { content_type: 'text/html' });
  assert.equal(node.jupyter_data.data['text/plain'].content, 'x');
  assert.deepEqual(preparedOutput(node), { kind: 'html', html: '<p>a</p>' });
});

test("the loader reads a chart from Plotly's HTML or JSON, and notes a chart it cannot read", async () => {
  const html = outputNode(display({ 'text/html': CHART }));
  const json = outputNode(cellWith('fig.show()').outputs[0]);
  const broken = outputNode(
    display({ 'text/html': '<div class="plotly-graph-div"></div><script>Plotly.newPlot(x)</script>' }),
  );
  const badJson = outputNode(display({ [PLOTLY_MIME]: '{"layout": {}}' }));
  await prepareOutputs(tree(html, json, broken, badJson), deps());
  assert.equal(html[OUTPUT_FIELD].kind, 'plotly');
  assert.equal(html[OUTPUT_FIELD].height, 525);
  assert.deepEqual(html[OUTPUT_FIELD].figure.data, plotlyFigureFromHtml(CHART).data);
  assert.equal(json[OUTPUT_FIELD].kind, 'plotly');
  assert.equal(json[OUTPUT_FIELD].height, PLOTLY_HEIGHT);
  assert.deepEqual(broken[OUTPUT_FIELD], { kind: 'failed' });
  assert.deepEqual(badJson[OUTPUT_FIELD], { kind: 'failed' });
  for (const node of [html, json, broken, badJson]) {
    for (const entry of Object.values(node.jupyter_data.data)) assert.equal(entry.content, undefined);
  }
});

test('a chart with a Mapbox tile map, which plotly.js 4 no longer draws, is noted as one that could not be drawn', async () => {
  assert.deepEqual(REMOVED_TRACE_TYPES, ['scattermapbox', 'densitymapbox', 'choroplethmapbox']);
  const figure = (type) =>
    JSON.stringify({ data: [{ type: 'scatter', y: [1] }, { type, lat: [1], lon: [2] }], layout: { mapbox: {} } });
  const nodes = REMOVED_TRACE_TYPES.map((type) => outputNode(display({ [PLOTLY_MIME]: figure(type) })));
  // From Plotly's HTML too.
  const html = outputNode(
    display({
      'text/html': CHART.replace(/"type":"scatter"/, '"type":"scattermapbox"'),
    }),
  );
  assert.notEqual(html.jupyter_data.data['text/html'].content, CHART);
  // Its replacement, on MapLibre, is drawn.
  const map = outputNode(display({ [PLOTLY_MIME]: figure('scattermap') }));
  await prepareOutputs(tree(...nodes, html, map), deps());
  for (const node of [...nodes, html]) assert.deepEqual(node[OUTPUT_FIELD], { kind: 'failed' });
  assert.equal(map[OUTPUT_FIELD].kind, 'plotly');
  // The README says so.
  const doesNotDo = read('README.md').split('## What the theme does not do')[1].split('\n## ')[0];
  for (const type of REMOVED_TRACE_TYPES) assert.match(doesNotDo, new RegExp(`\`${type}\``));
  assert.match(doesNotDo, /This chart could not be drawn\./);
});

test('HTML that shows nothing once sanitised falls back to its plain text, or to nothing', async () => {
  const loader = outputNode(display({ 'text/html': LOADER }));
  const altair = outputNode(
    display({
      'text/html': '<div id="vis"></div><script>vegaEmbed("#vis", spec)</script>',
      'text/plain': 'alt.Chart(...)',
    }),
  );
  const html = outputNode(
    display({
      'text/html': '<div id="x"></div><script>x()</script>',
      'text/plain': '<IPython.core.display.HTML object>',
    }),
  );
  await prepareOutputs(tree(loader, altair, html), deps());
  for (const node of [loader, altair, html]) assert.deepEqual(node[OUTPUT_FIELD], { kind: 'empty' });
  assert.equal(plainText(loader.jupyter_data.data), null, "Plotly's loader output: nothing");
  assert.equal(plainText(altair.jupyter_data.data)['text/plain'].content, 'alt.Chart(...)', "Altair's: its text");
  assert.equal(plainText(html.jupyter_data.data), null, 'a bare repr: nothing');
});

test('the loader reads stored outputs from the content server, each up to its limit', async () => {
  const big = 'x'.repeat(TEXT_MAX_BYTES + 1);
  const files = {
    'http://localhost:3100/a.html': '<table><tr><td>stored</td></tr></table>',
    'http://localhost:3100/b.json': JSON.stringify({ data: [{ y: [1] }], layout: {} }),
    'http://localhost:3100/c.txt': 'a long stream\n',
    'http://localhost:3100/d.txt': big,
    'http://localhost:3100/e.json': JSON.stringify({ content: 'old wrapper', content_type: 'text/plain' }),
  };
  const d = deps(files);
  const html = outputNode({
    output_type: 'display_data',
    data: { 'text/html': { content_type: 'text/html', path: '/base/_public/a.html' } },
  });
  const plotly = outputNode({
    output_type: 'display_data',
    data: { [PLOTLY_MIME]: { content_type: PLOTLY_MIME, path: 'http://localhost:3100/b.json' } },
  });
  const stream = outputNode({ output_type: 'stream', name: 'stdout', text: 'a long', path: '/base/_public/c.txt' });
  const huge = outputNode({ output_type: 'stream', name: 'stdout', text: 'x', path: '/base/_public/d.txt' });
  const text = outputNode({
    output_type: 'execute_result',
    data: { 'text/plain': { content_type: 'text/plain', path: '/base/_public/e.json' } },
  });
  const png = outputNode({
    output_type: 'display_data',
    data: { 'image/png': { content_type: 'image/png', path: '/base/_public/f.png' } },
  });
  const missing = outputNode({
    output_type: 'display_data',
    data: { 'text/html': { content_type: 'text/html', path: '/base/_public/gone.html' } },
  });
  const remote = outputNode({ output_type: 'error', traceback: 'x', path: 'https://other.org/t.txt' });
  await prepareOutputs(tree(html, plotly, stream, huge, text, png, missing, remote), d);
  assert.deepEqual(html[OUTPUT_FIELD], { kind: 'html', html: '<table><tr><td>stored</td></tr></table>' });
  assert.equal(plotly[OUTPUT_FIELD].kind, 'plotly');
  assert.equal(stream.jupyter_data.text, 'a long stream\n');
  assert.equal(stream.jupyter_data.path, undefined);
  // Too long to put in the page: the shared renderer fetches it in the browser.
  assert.equal(huge.jupyter_data.path, '/base/_public/d.txt');
  assert.equal(text.jupyter_data.data['text/plain'].content, 'old wrapper');
  assert.equal(png.jupyter_data.data['image/png'].path, '/base/_public/f.png', 'an image stays a file');
  assert.deepEqual(missing[OUTPUT_FIELD], { kind: 'empty' });
  assert.equal(remote.jupyter_data.path, 'https://other.org/t.txt', 'nothing is read from another site');
  assert.deepEqual(d.reads.map(([url, max]) => [url.slice(ROOTS.content.length), max]).sort(), [
    ['a.html', OUTPUT_MAX_BYTES],
    ['b.json', OUTPUT_MAX_BYTES],
    ['c.txt', TEXT_MAX_BYTES],
    ['d.txt', TEXT_MAX_BYTES],
    ['e.json', TEXT_MAX_BYTES],
    ['gone.html', OUTPUT_MAX_BYTES],
  ]);
  assert.equal(d.warnings.length, 2);
  assert.match(d.warnings.join('\n'), /d\.txt was not read \(it is too large\): the browser fetches it/);
  assert.match(d.warnings.join('\n'), /gone\.html was not read .*: it is drawn as its plain text, if it has any/);
});

test('a Plotly output that also has HTML, as plotly_mimetype+notebook writes, keeps neither the HTML nor its file', async () => {
  const files = {
    'http://localhost:3100/fig.json': FIGURE,
    'http://localhost:3100/fig.html': CHART,
  };
  // Stored in files: only the figure, which is drawn, is read.
  const stored = outputNode({
    output_type: 'display_data',
    data: {
      [PLOTLY_MIME]: { content_type: PLOTLY_MIME, path: '/base/_public/fig.json' },
      'text/html': { content_type: 'text/html', path: '/base/_public/fig.html' },
    },
  });
  // Inline: the HTML, with its scripts and a second copy of the figure, is dropped.
  const inline = outputNode(display({ [PLOTLY_MIME]: FIGURE, 'text/html': CHART }));
  const d = deps(files);
  await prepareOutputs(tree(stored, inline), d);
  assert.deepEqual(
    d.reads.map(([url]) => url),
    ['http://localhost:3100/fig.json'],
    'the HTML is never read',
  );
  for (const node of [stored, inline]) {
    assert.equal(node[OUTPUT_FIELD].kind, 'plotly');
    assert.deepEqual(node.jupyter_data.data['text/html'], { content_type: 'text/html' });
    assert.deepEqual(node.jupyter_data.data[PLOTLY_MIME], { content_type: PLOTLY_MIME });
    assert.doesNotMatch(JSON.stringify(node.jupyter_data), /<script|Plotly\.newPlot|cdn\.plot\.ly/);
    // The renderer plans the output as the loader did.
    assert.equal(planOutput(node.jupyter_data).kind, 'plotly');
  }
  assert.deepEqual(d.warnings, []);
});

test('an entry nothing draws, such as LaTeX or Markdown beside plain text, is neither read nor kept', async () => {
  const files = {
    'http://localhost:3100/eq.tex': '$$' + 'x'.repeat(900_000) + '$$',
    'http://localhost:3100/eq.md': '**x**',
    'http://localhost:3100/eq.txt': 'Eq(x, 1)',
  };
  const stored = outputNode({
    output_type: 'execute_result',
    data: {
      'text/latex': { content_type: 'text/latex', path: '/base/_public/eq.tex' },
      'text/markdown': { content_type: 'text/markdown', path: '/base/_public/eq.md' },
      'text/plain': { content_type: 'text/plain', path: '/base/_public/eq.txt' },
    },
  });
  const inline = outputNode(
    display({ 'text/latex': '$x = 1$', 'application/vnd.jupyter.widget-view+json': '{}', 'text/plain': 'x' }),
  );
  const script = outputNode(display({ 'application/javascript': 'alert(1)' }));
  const unknown = outputNode({
    output_type: 'unknown',
    data: { 'text/html': { content_type: 'text/html', content: '<b>x</b>' } },
  });
  const png = outputNode({
    output_type: 'display_data',
    data: {
      'image/png': { content_type: 'image/png', path: '/base/_public/a.png' },
      'text/html': { content_type: 'text/html', content: '<b>unused</b>' },
    },
  });
  const d = deps(files);
  await prepareOutputs(tree(stored, inline, script, unknown, png), d);
  // Only the plain text, which is drawn, is read.
  assert.deepEqual(
    d.reads.map(([url, max]) => [url, max]),
    [['http://localhost:3100/eq.txt', TEXT_MAX_BYTES]],
  );
  assert.deepEqual(stored.jupyter_data.data, {
    'text/latex': { content_type: 'text/latex' },
    'text/markdown': { content_type: 'text/markdown' },
    'text/plain': { content_type: 'text/plain', content: 'Eq(x, 1)' },
  });
  assert.deepEqual(inline.jupyter_data.data['text/latex'], { content_type: 'text/latex' });
  assert.deepEqual(inline.jupyter_data.data['application/vnd.jupyter.widget-view+json'], {
    content_type: 'application/vnd.jupyter.widget-view+json',
  });
  assert.equal(inline.jupyter_data.data['text/plain'].content, 'x');
  assert.deepEqual(script.jupyter_data.data['application/javascript'], { content_type: 'application/javascript' });
  assert.deepEqual(unknown.jupyter_data.data['text/html'], { content_type: 'text/html' });
  // An image is kept as it is, a file the page names; here the HTML is what is drawn.
  assert.deepEqual(png.jupyter_data.data['image/png'], { content_type: 'image/png', path: '/base/_public/a.png' });
  assert.deepEqual(png[OUTPUT_FIELD], { kind: 'html', html: '<b>unused</b>' });
  for (const node of [stored, inline]) assert.equal(planOutput(node.jupyter_data).kind, 'text');
  assert.equal(planOutput(script.jupyter_data).kind, 'none');
});

test("an image's stored plain text is read for its alt text, and its stored SVG is not read", async () => {
  const files = { 'http://localhost:3100/alt.txt': 'Lectures reviewed by week' };
  const node = outputNode({
    output_type: 'display_data',
    data: {
      'image/svg+xml': { content_type: 'image/svg+xml', path: '/base/_public/fig.svg' },
      'text/plain': { content_type: 'text/plain', path: '/base/_public/alt.txt' },
    },
  });
  const d = deps(files);
  await prepareOutputs(tree(node), d);
  assert.deepEqual(
    d.reads.map(([url]) => url),
    ['http://localhost:3100/alt.txt'],
  );
  const plan = planOutput(node.jupyter_data);
  assert.equal(plan.kind, 'svg');
  assert.equal(plan.alt, 'Lectures reviewed by week');
  assert.equal(imageSrc(plan.entry, 'image/svg+xml'), '/base/_public/fig.svg');
});

test("storedUrl: a stored file's URL on the content server, or none", () => {
  assert.equal(storedUrl('http://localhost:3100/a.html', ROOTS), 'http://localhost:3100/a.html');
  assert.equal(storedUrl('/base/_public/a.html', ROOTS), 'http://localhost:3100/a.html');
  assert.equal(storedUrl('https://other.org/a.html', ROOTS), null);
  assert.equal(storedUrl('/elsewhere/a.html', ROOTS), null);
  assert.equal(storedUrl(undefined, ROOTS), null);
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

test("the renderer draws only what this site's loader prepared", async () => {
  const node = outputNode(display({ 'text/html': '<p>a</p>' }));
  // Markup a page already carried, as content embedded from another project might, is not this loader's.
  node[OUTPUT_FIELD] = { kind: 'html', html: '<img src=x onerror=alert(1)>' };
  const embedded = outputNode(display({ 'text/plain': 'x' }));
  embedded[OUTPUT_FIELD] = { kind: 'html', html: '<script>alert(1)</script>' };
  await prepareOutputs(tree(node, embedded), deps());
  assert.deepEqual(node[OUTPUT_FIELD], { kind: 'html', html: '<p>a</p>' });
  assert.equal(OUTPUT_FIELD in embedded, false);
  // A tree another site sent did not pass through this site's loader.
  assert.equal(preparedOutput(node, true), undefined);
  for (const prepared of [undefined, 'x', { kind: 'html' }, { kind: 'script' }, { kind: 'plotly', figure: {} }]) {
    assert.equal(preparedOutput({ [OUTPUT_FIELD]: prepared }), undefined, JSON.stringify(prepared));
  }
});

// ---------- styles and registration ----------

test("an HTML output's frame contains its paint wherever it is drawn, a cross-reference preview included", () => {
  const css = read('styles/outputs.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter(([, , body]) => /\bcontain\s*:\s*paint\b/.test(body));
  assert.deepEqual(
    rules.map(([, selector]) => selector.trim()),
    ['.qm-output--html'],
  );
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
  // The renderer never sees an output's own HTML: it draws what the loader prepared.
  assert.doesNotMatch(read('app/components/Output.tsx'), /textOf|withoutScripts|fetch\(/);
});

test('every page loader prepares the outputs, after its diagrams', () => {
  const json = 'app/routes/($project)_.($a).($b).($c).($d).$slug[.json].tsx';
  assert.match(read('app/routes/$.tsx'), /\.then\(withDiagrams\)\s*\.then\(withOutputs\)/);
  assert.match(read('app/routes/_index.tsx'), /\.then\(withDiagrams\)\.then\(withOutputs\)/);
  assert.match(read(json), /pageJsonLoader\(\(page\) => withDiagrams\(page\)\.then\(withOutputs\)\)/);
  assert.match(read('app/outputs.server.ts'), /sanitize: sanitizeOutputHtml/);
});

test("a page's article is inside an execution scope with compute off, and thebe-core is not bundled", () => {
  const page = read('app/components/ManualPage.tsx');
  assert.match(page, /<BusyScopeProvider>\s*<ExecuteScopeProvider enable=\{false\} contents=\{page\}>/);
  assert.match(
    read('vite.config.ts'),
    /alias: \[\s*\{ find: \/\^thebe-core\$\/, replacement: fileURLToPath\(new URL\('\.\/app\/thebe-core\.ts'/,
  );
  assert.match(read('app/thebe-core.ts'), /^export \{\};$/m);
});

test('jupyterlab-plotly is not bundled, so the build carries one plotly.js, the theme\'s own', () => {
  const config = read('vite.config.ts');
  const alias = /\{\s*find: \/(\^jupyterlab-plotly[^\n]*)\/,\s*replacement: fileURLToPath\(new URL\('\.\/app\/jupyterlab-plotly\.ts'/.exec(
    config,
  );
  assert.ok(alias, 'vite.config.ts aliases jupyterlab-plotly to app/jupyterlab-plotly.ts');
  assert.match(read('app/jupyterlab-plotly.ts'), /^export \{\};$/m);
  // Every import of it in the shared renderer is aliased.
  const find = new RegExp(alias[1]);
  const jupyter = new URL('./', import.meta.resolve('@myst-theme/jupyter'));
  const specifiers = readdirSync(jupyter)
    .filter((file) => file.endsWith('.js'))
    .flatMap((file) => [
      ...readFileSync(new URL(file, jupyter), 'utf8').matchAll(/(?:import\(|from )\s*['"](jupyterlab-plotly[^'"]*)['"]/g),
    ])
    .map((m) => m[1]);
  assert.ok(specifiers.length > 0, '@myst-theme/jupyter imports jupyterlab-plotly');
  for (const specifier of specifiers) assert.match(specifier, find);
  // The chart's own plotly.js is the theme's, not jupyterlab-plotly's.
  assert.match(read('package.json'), /"plotly\.js": "\^4\./);
  assert.match(read('app/components/Output.tsx'), /import\('plotly\.js\/dist\/plotly'\)/);
  // The chart is drawn with the theme's layout defaults (the 2.35 map framing).
  assert.match(read('app/components/Output.tsx'), /layout: chartLayout\(figure\.layout\)/);
});
