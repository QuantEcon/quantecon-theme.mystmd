/**
 * A notebook cell's outputs: which renderer draws each one, and the parts of
 * an output the manual prepares on the server and draws itself
 * (app/components/Output.tsx).
 *
 * mystmd stores each output as the cell's Jupyter output, its `jupyter_data`,
 * with each MIME type's content inline, or, past 25,000 characters or for a
 * raster image, in a file the site serves, named by `path`.
 *
 * The shared renderer (`@myst-theme/jupyter`) draws a stream, an error and
 * plain text as plain HTML, on the server. It draws HTML, SVG and Plotly in
 * the browser with thebe-core, JupyterLab's renderers, which run an output's
 * scripts and load MathJax from cdnjs.cloudflare.com for every HTML or SVG
 * output. The manual draws those, and raster images, itself:
 *
 *   - the page loaders (app/outputs.server.ts) call prepareOutputs, which
 *     reads what mystmd stored in files, sanitises each HTML output
 *     (app/outputHtml.server.ts) and reads each Plotly figure, and puts the
 *     result on the output node, under OUTPUT_FIELD;
 *   - the renderer draws only what the loader put there, never an output's
 *     own HTML, and nothing from a tree another site sent;
 *   - an image, raster or SVG, is an <img>, which runs no script.
 *
 * Any other type is drawn as its plain text, if it has one.
 *
 * Plain TypeScript with no imports, so tests/unit reads it under
 * `node --test`.
 */

/** One MIME type's content in an output, as mystmd writes it. */
export type MimeEntry = {
  content_type?: string;
  /** The content, when it is inline: text, or a Plotly figure's JSON. */
  content?: unknown;
  /** The file the content is in, when it is not inline. */
  path?: string;
  hash?: string;
};

/** A cell's output, as mystmd stores it in an `output` node's `jupyter_data`. */
export type CellOutput = {
  output_type?: string;
  /** A stream's name: `stdout` or `stderr`. */
  name?: string;
  /** A stream's text, inline. */
  text?: unknown;
  /** An error's traceback, inline. */
  traceback?: unknown;
  /** A stream's or an error's file, when its text is not inline. */
  path?: string;
  data?: Record<string, MimeEntry>;
  [key: string]: unknown;
};

/** Plotly's own MIME type: the figure as JSON. */
export const PLOTLY_MIME = 'application/vnd.plotly.v1+json';

/**
 * The MIME types the shared renderer draws as plain HTML (its
 * `DIRECT_MIME_TYPES`): an output whose types are all here never reaches
 * thebe-core.
 */
export const SHARED_MIME_TYPES = ['text/plain', 'image/png', 'image/jpeg', 'image/gif', 'image/bmp'];

const RASTER = SHARED_MIME_TYPES.filter((type) => type.startsWith('image/'));

/**
 * How an output is drawn, and the class its frame takes (`qm-output--` and
 * the kind):
 *
 *   stream, stderr, error, text   the shared renderer, given only plain text
 *   image, svg                    an <img>, with the output's plain text as
 *                                 its alt text (altText)
 *   html, plotly                  what the loader prepared (OUTPUT_FIELD)
 *   invalid                       the shared renderer, which reports it
 *   none                          nothing: no type the manual draws
 */
export type OutputPlan =
  | { kind: 'stream' | 'stderr' | 'error' | 'invalid' }
  | { kind: 'text'; data: Record<string, MimeEntry> }
  | { kind: 'html' | 'plotly'; entry: MimeEntry }
  | { kind: 'image'; entry: MimeEntry; type: string; alt: string }
  | { kind: 'svg'; entry: MimeEntry; alt: string }
  | { kind: 'none' };

/**
 * Which renderer draws an output. Of an execute result's or display's MIME
 * types, the first of these it has wins, as JupyterLab ranks them: Plotly's
 * JSON, HTML, SVG, a raster image, then plain text.
 */
export function planOutput(output: unknown): OutputPlan {
  if (!output || typeof output !== 'object') return { kind: 'invalid' };
  const { output_type: type, name, data } = output as CellOutput;
  if (type === 'stream') return { kind: name === 'stderr' ? 'stderr' : 'stream' };
  if (type === 'error') return { kind: 'error' };
  if (type !== 'execute_result' && type !== 'display_data' && type !== 'update_display_data') {
    return { kind: 'invalid' };
  }
  const bundle = data && typeof data === 'object' ? data : {};
  if (bundle[PLOTLY_MIME]) return { kind: 'plotly', entry: bundle[PLOTLY_MIME] };
  if (bundle['text/html']) return { kind: 'html', entry: bundle['text/html'] };
  const alt = altText(textOf(bundle['text/plain']));
  if (bundle['image/svg+xml']) return { kind: 'svg', entry: bundle['image/svg+xml'], alt };
  const raster = RASTER.find((type) => bundle[type]);
  if (raster) return { kind: 'image', entry: bundle[raster], type: raster, alt };
  const text = plainText(bundle);
  return text ? { kind: 'text', data: text } : { kind: 'none' };
}

/** An entry's inline content as text: a string as it is, a JSON value as JSON. */
export function textOf(entry: MimeEntry | undefined): string | undefined {
  const content = entry?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content) && content.every((line) => typeof line === 'string')) return content.join('');
  if (content && typeof content === 'object') return JSON.stringify(content);
  return undefined;
}

/**
 * True for Python's default repr of an object, one line in angle brackets
 * (`<Figure size 800x300 with 1 Axes>`, `<IPython.core.display.HTML
 * object>`), which says what the object is, not what it shows.
 */
export function isBareRepr(text: string): boolean {
  return /^<[^<>\n]+>$/.test(text.trim());
}

/** An image's alt text: the output's plain text, unless it is a bare repr. */
export function altText(text: string | undefined): string {
  return text && !isBareRepr(text) ? text.trim() : '';
}

/**
 * An output's plain text, as the data the shared renderer draws it from,
 * or null when it has none, or only a bare repr (isBareRepr).
 */
export function plainText(bundle: Record<string, MimeEntry> | undefined): Record<string, MimeEntry> | null {
  const entry = bundle?.['text/plain'];
  const text = textOf(entry);
  if (!entry || text === undefined || isBareRepr(text)) return null;
  return { 'text/plain': entry };
}

/** An image's `src`: its file, else its inline content as a data URL. */
export function imageSrc(entry: MimeEntry, type: string): string | undefined {
  if (typeof entry.path === 'string' && entry.path) return entry.path;
  const inline = textOf(entry);
  if (inline === undefined) return undefined;
  return type === 'image/svg+xml' ? svgDataUrl(inline) : `data:${type};base64,${inline.replace(/\s+/g, '')}`;
}

/**
 * The content of an entry's file, as read from its `path`. An older mystmd
 * wrote a `.json` file of `{ content, content_type }`, as the shared
 * renderer also reads; any other file is the content itself, a Plotly
 * figure's JSON included.
 */
export function storedContent(text: string, path: string): string {
  if (!path.endsWith('.json')) return text;
  try {
    const value = JSON.parse(text);
    const keys = isRecord(value) ? Object.keys(value).sort() : [];
    if (
      keys.length === 2 &&
      keys[0] === 'content' &&
      keys[1] === 'content_type' &&
      typeof value.content === 'string'
    ) {
      return value.content;
    }
  } catch {
    // Not JSON: the content itself.
  }
  return text;
}

/**
 * True when HTML shows nothing: no text, and no element but a bare div,
 * span, paragraph, line break or canvas, once any script and style is gone.
 * Plotly's `notebook_connected` renderer writes one such output, which loads
 * plotly.js, before its chart; a chart that a library's script draws
 * (Altair, Bokeh) is another.
 */
export function showsNothing(html: string): boolean {
  return (
    html
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<\/?(?:div|span|p|br|canvas)\b[^>]*>/gi, '')
      .replace(/&nbsp;/g, '')
      .trim() === ''
  );
}

/** A Plotly figure: its traces, layout and config, and an animation's frames. */
export type PlotlyFigure = {
  data: unknown[];
  layout: Record<string, unknown>;
  config: Record<string, unknown>;
  frames?: unknown[];
};

/** Plotly's own default height, for a figure that sets none. */
export const PLOTLY_HEIGHT = 450;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

/** A figure from Plotly's JSON output: an object, or its text. */
export function plotlyFigure(content: unknown): PlotlyFigure | null {
  let value = content;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      return null;
    }
  }
  if (!isRecord(value) || !Array.isArray(value.data)) return null;
  return {
    data: value.data,
    layout: isRecord(value.layout) ? value.layout : {},
    config: isRecord(value.config) ? value.config : {},
    ...(Array.isArray(value.frames) ? { frames: value.frames } : {}),
  };
}

/**
 * Where the JSON value or JavaScript string that starts at `i` ends, or -1.
 * A string may be in double or single quotes; brackets nest, and a bracket
 * inside a string is text.
 */
function valueEnd(text: string, i: number): number {
  const c = text[i];
  if (c === '"' || c === "'") {
    for (let j = i + 1; j < text.length; j++) {
      if (text[j] === '\\') j++;
      else if (text[j] === c) return j + 1;
    }
    return -1;
  }
  if (c === '[' || c === '{') {
    let depth = 0;
    for (let j = i; j < text.length; j++) {
      const ch = text[j];
      if (ch === '"') {
        const end = valueEnd(text, j);
        if (end < 0) return -1;
        j = end - 1;
      } else if (ch === '[' || ch === '{') depth++;
      else if (ch === ']' || ch === '}') {
        depth--;
        if (depth === 0) return j + 1;
      }
    }
    return -1;
  }
  const literal = /^(?:-?\d[\d.eE+-]*|true|false|null)/.exec(text.slice(i, i + 64));
  return literal ? i + literal[0].length : -1;
}

/**
 * The first `count` arguments of the call whose opening parenthesis ends at
 * `start`, each a JSON value or a JavaScript string, or null.
 */
function callArguments(text: string, start: number, count: number): unknown[] | null {
  const args: unknown[] = [];
  let i = start;
  for (let n = 0; n < count; n++) {
    while (/\s/.test(text[i] ?? '')) i++;
    if (n > 0) {
      if (text[i] !== ',') return null;
      i++;
      while (/\s/.test(text[i] ?? '')) i++;
    }
    const end = valueEnd(text, i);
    if (end < 0) return null;
    const source = text.slice(i, end);
    if (source.startsWith("'")) args.push(source.slice(1, -1));
    else {
      try {
        args.push(JSON.parse(source));
      } catch {
        return null;
      }
    }
    i = end;
  }
  return args;
}

/**
 * The figure in the HTML that Plotly writes for a chart (`fig.show()` with
 * the `notebook`, `notebook_connected` or `cdn` renderer, or
 * `fig.to_html()`): the arguments of its `Plotly.newPlot(id, data, layout,
 * config)` call, and an animation's frames from its `Plotly.addFrames`. The
 * HTML's own script loads plotly.js from cdn.plot.ly, and MathJax from
 * cdnjs.cloudflare.com; the manual draws the figure with the plotly.js the
 * site serves instead. Null for HTML that is not a Plotly chart.
 */
export function plotlyFigureFromHtml(html: string): PlotlyFigure | null {
  const call = /\bPlotly\.newPlot\(/.exec(html);
  if (!call) return null;
  const args = callArguments(html, call.index + call[0].length, 4);
  if (!args) return null;
  const [id, data, layout, config] = args;
  if (typeof id !== 'string' || !Array.isArray(data) || !isRecord(layout) || !isRecord(config)) return null;
  const figure: PlotlyFigure = { data, layout, config };
  const frames = /\bPlotly\.addFrames\(/.exec(html);
  const frameArgs = frames && callArguments(html, frames.index + frames[0].length, 2);
  if (frameArgs && Array.isArray(frameArgs[1])) figure.frames = frameArgs[1];
  return figure;
}

/** True for HTML that Plotly wrote for a chart, whether or not its figure can be read. */
export function isPlotlyHtml(html: string): boolean {
  return /<div\b[^>]*\bclass="plotly-graph-div"/.test(html);
}

/**
 * The height, in pixels, a chart is drawn at: its layout's, else the height
 * Plotly's HTML gives the chart's `div` (525px from `fig.show()`), else
 * Plotly's default.
 */
export function plotlyHeight(figure: PlotlyFigure, html?: string): number {
  const own = figure.layout.height;
  if (typeof own === 'number' && own > 0) return own;
  const div = html && /<div\b[^>]*\bclass="plotly-graph-div"[^>]*>/.exec(html)?.[0];
  const height = div && /\bheight:\s*(\d+(?:\.\d+)?)px/.exec(div)?.[1];
  return height ? Number(height) : PLOTLY_HEIGHT;
}

/** An inline SVG as an image's `src`, a data URL. */
export function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

/**
 * The folder, under the site's base URL, that a geographic chart's maps
 * (plotly.js's topojson files) are served from: the build copies them into
 * the theme's public folder (scripts/topojson.mjs).
 */
export const TOPOJSON_DIR = 'plotly-topojson';

/**
 * A chart's config as the manual draws it: the figure's own, resizing with
 * the window, and with its maps from the site (`topojsonURL`), where
 * plotly.js would fetch them from https://cdn.plot.ly/. Unless the figure
 * asks for it, the mode bar has no button that sends the chart to
 * `plotlyServerURL` (`showSendToCloud`), which plotly.js 4 shows by default
 * and plotly.js 2 did not.
 */
export function chartConfig(config: Record<string, unknown>, baseurl = ''): Record<string, unknown> {
  return {
    showSendToCloud: false,
    ...config,
    responsive: true,
    topojsonURL: `${baseurl.replace(/\/+$/, '')}/${TOPOJSON_DIR}/`,
  };
}

/**
 * A chart's layout as the manual draws it: the figure's own, with its
 * template's default for a geographic subplot's `fitbounds` set to `false`
 * unless the template sets one. plotly.js 4 changed that default from
 * `false` to `'locations'`, which zooms a map to its data; with `false` a
 * map is framed as the figure's own view and scope say, as plotly.js 2 and
 * 3 frame it. A template's `layout.geo` is the default for every geographic
 * subplot (`geo`, `geo2`, …), and a subplot's own `fitbounds` still wins.
 */
export function chartLayout(layout: Record<string, unknown>): Record<string, unknown> {
  const template = isRecord(layout.template) ? layout.template : {};
  const templateLayout = isRecord(template.layout) ? template.layout : {};
  const geo = isRecord(templateLayout.geo) ? templateLayout.geo : {};
  return {
    ...layout,
    template: { ...template, layout: { ...templateLayout, geo: { fitbounds: false, ...geo } } },
  };
}

/**
 * The Plotly trace types that plotly.js 4 no longer draws: the tile maps on
 * Mapbox, which plotly.js 3 deprecated for `scattermap`, `densitymap` and
 * `choroplethmap`. plotly.js 4 would draw a figure with one as empty axes,
 * so the loader notes that the chart could not be drawn instead.
 */
export const REMOVED_TRACE_TYPES = ['scattermapbox', 'densitymapbox', 'choroplethmapbox'];

/** True for a figure with a trace that plotly.js 4 no longer draws (REMOVED_TRACE_TYPES). */
export function hasRemovedTrace(figure: PlotlyFigure): boolean {
  return figure.data.some((trace) => isRecord(trace) && REMOVED_TRACE_TYPES.includes(trace.type as string));
}

/** A chart's title, as text, for its accessible name: its layout's, else none. */
export function plotlyTitle(figure: PlotlyFigure): string | undefined {
  const { title } = figure.layout;
  const text = typeof title === 'string' ? title : isRecord(title) ? title.text : undefined;
  if (typeof text !== 'string') return undefined;
  const plain = text
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return plain || undefined;
}

/** Where an output node carries what the page loader prepared for it (prepareOutputs). */
export const OUTPUT_FIELD = 'qmOutput';

/**
 * What the page loader prepared for an HTML or Plotly output:
 *
 *   html    the output's HTML, sanitised
 *   plotly  the chart's figure, read from Plotly's JSON or its HTML, and the
 *           height it is drawn at
 *   failed  a chart whose figure could not be read, or that plotly.js no
 *           longer draws (REMOVED_TRACE_TYPES)
 *   empty   nothing to draw: HTML that shows nothing once sanitised, or
 *           content that could not be read; the output's plain text is drawn
 *           instead, if it has any
 */
export type PreparedOutput =
  | { kind: 'html'; html: string }
  | { kind: 'plotly'; figure: PlotlyFigure; height: number }
  | { kind: 'failed' }
  | { kind: 'empty' };

/** The largest stored HTML output or Plotly figure the loader reads: 16 MiB. */
export const OUTPUT_MAX_BYTES = 16 * 1024 * 1024;
/**
 * The largest stored stream, traceback or plain text the loader reads, and
 * so puts in the page: 1 MiB. A longer one is left to the shared renderer,
 * which fetches it in the browser.
 */
export const TEXT_MAX_BYTES = 1024 * 1024;

/** The two places a page's files are named from (as app/diagrams.ts names them). */
export type FileRoots = { content: string; public: string };

type Read = { ok: true; text: string } | { ok: false; reason: string };

export type OutputDeps = {
  roots: FileRoots;
  /** A file's text from the content server, read up to `maxBytes`. */
  read: (url: string, maxBytes: number) => Promise<Read>;
  /** Output HTML, sanitised (app/outputHtml.server.ts). */
  sanitize: (html: string) => string;
  warn: (message: string) => void;
};

type OutputNode = {
  type?: string;
  children?: OutputNode[];
  jupyter_data?: unknown;
  [field: string]: unknown;
};

/**
 * The content server's URL for a stored output's file, or null when it is
 * not one of the site's own. The page loader has pointed `path` at the
 * content server (`myst start`) or at the static folder (`/_public/…`),
 * which the content server serves from its root.
 */
export function storedUrl(path: unknown, roots: FileRoots): string | null {
  if (typeof path !== 'string') return null;
  if (path.startsWith(roots.content)) return path;
  if (path.startsWith(roots.public)) return roots.content + path.slice(roots.public.length);
  return null;
}

/**
 * Reads a stored file's text from the content server into `set`, and
 * returns true; or warns that it was not read, and what happens instead.
 * A file that is not one of the site's own is not read.
 */
async function readFile(
  path: unknown,
  maxBytes: number,
  set: (text: string) => void,
  instead: string,
  deps: OutputDeps,
): Promise<boolean> {
  const url = storedUrl(path, deps.roots);
  if (!url) return false;
  const read = await deps.read(url, maxBytes);
  if (!read.ok) {
    deps.warn(`A cell output stored in ${String(path)} was not read (${read.reason}): ${instead}.`);
    return false;
  }
  set(storedContent(read.text, String(path)));
  return true;
}

/** Reads a MIME entry's stored file into its `content`, as readFile does. */
async function readEntry(entry: MimeEntry, maxBytes: number, instead: string, deps: OutputDeps) {
  if (entry.path && (await readFile(entry.path, maxBytes, (text) => (entry.content = text), instead, deps))) {
    delete entry.path;
  }
}

/**
 * Prepares one output, in place. A stream's text or an error's traceback
 * is read from its file, up to TEXT_MAX_BYTES. Of any other output, only
 * what is drawn is read: its plain text first, up to TEXT_MAX_BYTES, which
 * a text output draws, an image takes as its alt text and an HTML output
 * falls back to; then, for an HTML or Plotly output, that entry, up to
 * OUTPUT_MAX_BYTES, from which the loader prepares what the renderer draws.
 * An image is not read: the page shows it from its file. Every entry but
 * the plain text and the images, the HTML or JSON just prepared included,
 * then loses its content and its file, so the page carries only the plain
 * text, the images, and the sanitised HTML or the figure. The entries
 * themselves stay, so the renderer plans the output as the loader did.
 */
async function prepareOutput(node: OutputNode, output: CellOutput, deps: OutputDeps) {
  if (output.output_type === 'stream' || output.output_type === 'error') {
    const key = output.output_type === 'stream' ? 'text' : 'traceback';
    const set = (text: string) => (output[key] = text);
    if (await readFile(output.path, TEXT_MAX_BYTES, set, 'the browser fetches it', deps)) delete output.path;
    return;
  }
  const bundle = isRecord(output.data) ? (output.data as Record<string, MimeEntry>) : undefined;
  if (!bundle) return;
  const plain = bundle['text/plain'];
  if (isRecord(plain)) await readEntry(plain, TEXT_MAX_BYTES, 'the page shows none of it', deps);
  const plan = planOutput(output);
  if (plan.kind === 'html' || plan.kind === 'plotly') {
    const instead = 'it is drawn as its plain text, if it has any';
    await readEntry(plan.entry, OUTPUT_MAX_BYTES, instead, deps);
    node[OUTPUT_FIELD] = plan.kind === 'html' ? prepareHtml(plan.entry, deps) : preparePlotly(plan.entry);
  }
  for (const [type, entry] of Object.entries(bundle)) {
    if (type === 'text/plain' || type.startsWith('image/') || !isRecord(entry)) continue;
    delete entry.content;
    delete entry.path;
  }
}

/** What an HTML output is drawn as: a chart, its sanitised HTML, or nothing. */
function prepareHtml(entry: MimeEntry, deps: OutputDeps): PreparedOutput {
  const html = textOf(entry);
  if (html === undefined) return { kind: 'empty' };
  const figure = plotlyFigureFromHtml(html);
  if (figure) return prepareChart(figure, plotlyHeight(figure, html));
  if (isPlotlyHtml(html)) return { kind: 'failed' };
  let clean: string;
  try {
    clean = deps.sanitize(html);
  } catch (error) {
    deps.warn(
      `An HTML output could not be sanitised (${error instanceof Error ? error.message : String(error)}).`,
    );
    return { kind: 'empty' };
  }
  return showsNothing(clean) ? { kind: 'empty' } : { kind: 'html', html: clean };
}

/** What Plotly's own output is drawn as: its chart, or a note that it could not be. */
function preparePlotly(entry: MimeEntry): PreparedOutput {
  const figure = plotlyFigure(entry.content);
  return figure ? prepareChart(figure, plotlyHeight(figure)) : { kind: 'failed' };
}

/** A figure's chart, at its height, or a note where plotly.js no longer draws one of its traces. */
function prepareChart(figure: PlotlyFigure, height: number): PreparedOutput {
  return hasRemovedTrace(figure) ? { kind: 'failed' } : { kind: 'plotly', figure, height };
}

function outputNodes(node: OutputNode, out: OutputNode[] = []): OutputNode[] {
  // Whatever a node already carries was not made by this loader.
  delete node[OUTPUT_FIELD];
  if (node.type === 'output') out.push(node);
  node.children?.forEach((child) => outputNodes(child, out));
  return out;
}

/**
 * Prepares every output of a page, in place (the page loaders,
 * app/outputs.server.ts): reads what mystmd stored in files that the page
 * draws, and puts on each HTML or Plotly output, under OUTPUT_FIELD, what
 * the renderer draws (prepareOutput). A node that already carried
 * OUTPUT_FIELD, as content embedded from another project might, loses it
 * first.
 */
export async function prepareOutputs(tree: OutputNode, deps: OutputDeps): Promise<void> {
  await Promise.all(
    outputNodes(tree).map(async (node) => {
      const output = node.jupyter_data;
      if (isRecord(output)) await prepareOutput(node, output as CellOutput, deps);
    }),
  );
}

const PREPARED_KINDS = ['html', 'plotly', 'failed', 'empty'];

/**
 * What the loader prepared for an output node, or undefined: none, or a
 * tree from another site (`fromOtherSite`, app/diagrams.ts), whose output
 * did not pass through this site's loader.
 */
export function preparedOutput(node: OutputNode, fromOtherSite = false): PreparedOutput | undefined {
  if (fromOtherSite) return undefined;
  const prepared = node[OUTPUT_FIELD];
  if (!isRecord(prepared) || !PREPARED_KINDS.includes(prepared.kind as string)) return undefined;
  if (prepared.kind === 'html' && typeof prepared.html !== 'string') return undefined;
  if (prepared.kind === 'plotly' && !(isRecord(prepared.figure) && typeof prepared.height === 'number'))
    return undefined;
  return prepared as PreparedOutput;
}
