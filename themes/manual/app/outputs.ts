/**
 * A notebook cell's outputs: which renderer draws each one, and the parts of
 * an output the manual draws itself (app/components/Output.tsx).
 *
 * mystmd stores each output as the cell's Jupyter output, its `jupyter_data`,
 * with each MIME type's content inline, or, past 25,000 characters or for a
 * raster image, in a file the site serves, named by `path`.
 *
 * The shared renderer (`@myst-theme/jupyter`) draws a stream, an error, plain
 * text and a PNG, JPEG, GIF or BMP image as plain HTML, on the server. It
 * draws every other type (HTML, SVG, Plotly) in the browser with thebe-core,
 * JupyterLab's renderers, which run the output's scripts and load MathJax
 * from cdnjs.cloudflare.com for every HTML or SVG output. The manual draws
 * those three itself, with nothing from another site: HTML and SVG on the
 * server, without the HTML's scripts, and a Plotly chart with the plotly.js
 * the site serves. Any other type is drawn as its plain text, if it has one.
 *
 * Plain TypeScript with no imports, so tests/unit reads it under
 * `node --test`.
 */

/** One MIME type's content in an output, as mystmd writes it. */
export type MimeEntry = {
  content_type?: string;
  /** The content, when it is inline: text, or a Plotly figure's JSON. */
  content?: unknown;
  /** The file the content is in, from the site's root, when it is not inline. */
  path?: string;
  hash?: string;
};

/** A cell's output, as mystmd stores it in an `output` node's `jupyter_data`. */
export type CellOutput = {
  output_type?: string;
  /** A stream's name: `stdout` or `stderr`. */
  name?: string;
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
 *   stream, stderr, error, text, image  the shared renderer, given only the
 *                                       MIME types it draws as plain HTML
 *   html, svg, plotly                   the manual's own (Output.tsx)
 *   invalid                             the shared renderer, which reports it
 *   none                                nothing: no type the manual draws
 */
export type OutputPlan =
  | { kind: 'stream' | 'stderr' | 'error' | 'invalid' }
  | { kind: 'text' | 'image'; data: Record<string, MimeEntry> }
  | { kind: 'html' | 'plotly'; entry: MimeEntry }
  | { kind: 'svg'; entry: MimeEntry; alt?: string }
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
  if (bundle['image/svg+xml']) {
    return { kind: 'svg', entry: bundle['image/svg+xml'], alt: textOf(bundle['text/plain']) };
  }
  const shared = Object.fromEntries(
    Object.entries(bundle).filter(([type]) => SHARED_MIME_TYPES.includes(type)),
  );
  if (RASTER.some((type) => shared[type])) return { kind: 'image', data: shared };
  if (shared['text/plain']) return { kind: 'text', data: shared };
  return { kind: 'none' };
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
 * The content of an entry's file, as fetched from its `path`. An older
 * mystmd wrote a `.json` file of `{ content, content_type }`, as the shared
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
 * Output HTML without its scripts: the manual does not run an output's
 * scripts, as JupyterLab does not run an untrusted notebook's. A script left
 * open at the end is cut off with everything after it.
 */
export function withoutScripts(html: string): string {
  return html.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '').replace(/<script\b[\s\S]*$/i, '');
}

/**
 * True when output HTML shows nothing once its scripts are gone: no text,
 * and no element but a style or a bare div, span, paragraph or line break.
 * Plotly's `notebook_connected` renderer writes one such output, which loads
 * plotly.js, before its chart.
 */
export function showsNothing(html: string): boolean {
  return (
    withoutScripts(html)
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, '')
      .replace(/<\/?(?:div|span|p|br)\b[^>]*>/gi, '')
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
