import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { GenericNode } from 'myst-common';
import { useIsScrollable, type NodeRenderer } from '@myst-theme/providers';
import { OUTPUT_RENDERERS } from '@myst-theme/jupyter';
import {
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
  type MimeEntry,
  type OutputPlan,
  type PlotlyFigure,
} from '~/outputs';

/** The shared renderer's output, for a stream, an error, plain text and a raster image. */
const SharedOutput = OUTPUT_RENDERERS.output as NodeRenderer;

/**
 * One output of a notebook cell, in the manual's frame (styles/outputs.css):
 *
 *   <div class="qm-output qm-output--stream">…the output…</div>
 *
 * app/outputs.ts decides who draws it. A stream, an error, plain text and a
 * PNG, JPEG, GIF or BMP image are the shared renderer's, given only the MIME
 * types it draws as plain HTML, so it never loads thebe-core. HTML, SVG and
 * a Plotly chart are the manual's own, below. While the output is wider
 * than the frame, the frame scrolls sideways and is a named region in the
 * tab order, as a scrolling table's is, so a keyboard can scroll it.
 */
export const Output: NodeRenderer = ({ node, className }) => {
  const plan = planOutput(node.jupyter_data);
  switch (plan.kind) {
    case 'stream':
    case 'stderr':
    case 'error':
      return (
        <OutputFrame kind={plan.kind}>
          <SharedOutput node={node} />
        </OutputFrame>
      );
    case 'text':
    case 'image':
      return (
        <OutputFrame kind={plan.kind}>
          <SharedOutput node={narrowed(node, plan)} />
        </OutputFrame>
      );
    case 'html':
      return <HtmlOutput entry={plan.entry} />;
    case 'svg':
      return <SvgOutput entry={plan.entry} alt={plan.alt} />;
    case 'plotly':
      return <PlotlyOutput entry={plan.entry} />;
    case 'invalid':
      // The shared renderer reports an output it cannot read.
      return <SharedOutput node={node} className={className} />;
    default:
      return null;
  }
};

/** The output node with only the MIME types the shared renderer draws as plain HTML. */
function narrowed(node: GenericNode, plan: Extract<OutputPlan, { data: unknown }>): GenericNode {
  return { ...node, jupyter_data: { ...node.jupyter_data, data: plan.data } };
}

/** The frame every output is drawn in, which scrolls sideways when the output is wider. */
function OutputFrame({ kind, children }: { kind: string; children?: ReactNode }) {
  const { ref, isScrollable } = useIsScrollable<HTMLDivElement>();
  return (
    <div
      ref={ref}
      className={`qm-output qm-output--${kind}`}
      tabIndex={isScrollable ? 0 : undefined}
      role={isScrollable ? 'region' : undefined}
      aria-label={isScrollable ? 'Scrollable output' : undefined}
    >
      {children}
    </div>
  );
}

/**
 * An entry's content: inline, on the server and in the browser, or fetched
 * in the browser from its file, as the shared renderer fetches a long
 * stream.
 */
function useContent(entry: MimeEntry): { content?: string; failed?: boolean } {
  const inline = textOf(entry);
  const [fetched, setFetched] = useState<{ content?: string; failed?: boolean }>({});
  useEffect(() => {
    if (inline !== undefined || !entry.path) return;
    let live = true;
    const path = entry.path;
    fetch(path)
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error(`${res.status}`))))
      .then((text) => live && setFetched({ content: storedContent(text, path) }))
      .catch(() => live && setFetched({ failed: true }));
    return () => {
      live = false;
    };
  }, [inline, entry.path]);
  return inline !== undefined ? { content: inline } : fetched;
}

/**
 * What an output whose content is still loading shows in its frame, or, with
 * `failed`, one that could not be loaded or drawn.
 */
function Pending({ kind, failed }: { kind: string; failed?: boolean | string }) {
  const note =
    typeof failed === 'string' ? failed : failed ? 'This output could not be loaded.' : 'Loading the output…';
  return (
    <OutputFrame kind={kind}>
      <p className="qm-output__note">{note}</p>
    </OutputFrame>
  );
}

/**
 * HTML, such as a pandas table, drawn into the page on the server, without
 * its scripts (app/outputs.ts):
 *
 *   <div class="qm-output qm-output--html"><div class="qm-output__html">…</div></div>
 *
 * HTML that Plotly writes for a chart is drawn as a chart instead, and HTML
 * that shows nothing without its scripts, as the output that loads Plotly's
 * library, is left out.
 */
function HtmlOutput({ entry }: { entry: MimeEntry }) {
  const { content, failed } = useContent(entry);
  const figure = useMemo(() => (content === undefined ? null : plotlyFigureFromHtml(content)), [content]);
  const html = useMemo(() => (content === undefined ? '' : withoutScripts(content)), [content]);
  if (content === undefined) return <Pending kind="html" failed={failed} />;
  if (figure) return <PlotlyChart figure={figure} height={plotlyHeight(figure, content)} />;
  // A chart whose figure cannot be read: without its scripts it would be an empty box.
  if (isPlotlyHtml(content)) return <Pending kind="plotly" failed="This chart could not be drawn." />;
  if (showsNothing(content)) return null;
  return (
    <OutputFrame kind="html">
      <div className="qm-output__html" dangerouslySetInnerHTML={{ __html: html }} />
    </OutputFrame>
  );
}

/**
 * An SVG image, as JupyterLab draws one: an <img> of the SVG, so it can run
 * no script and load nothing, scaled to the column. Its alt text is the
 * output's plain text, as the shared renderer gives a PNG's.
 */
function SvgOutput({ entry, alt }: { entry: MimeEntry; alt?: string }) {
  const inline = textOf(entry);
  const src = inline !== undefined ? svgDataUrl(inline) : entry.path;
  if (!src) return null;
  return (
    <OutputFrame kind="svg">
      <img src={src} alt={alt ?? 'Image produced in Jupyter'} />
    </OutputFrame>
  );
}

/** Plotly's own output, its figure as JSON. */
function PlotlyOutput({ entry }: { entry: MimeEntry }) {
  const { content, failed } = useContent(entry);
  const figure = useMemo(() => (content === undefined ? null : plotlyFigure(content)), [content]);
  if (content === undefined) return <Pending kind="plotly" failed={failed} />;
  if (!figure) return <Pending kind="plotly" failed="This chart could not be drawn." />;
  return <PlotlyChart figure={figure} height={plotlyHeight(figure)} />;
}

type PlotlyLibrary = {
  newPlot(el: HTMLElement, figure: PlotlyFigure): Promise<unknown>;
  purge(el: HTMLElement): void;
};

/**
 * A Plotly chart, drawn in the browser with plotly.js from the site's own
 * files: the copy the shared renderer bundles, which loads only on a page
 * with a chart. It fills the column's width, resizing with the window, at
 * the figure's own height. The server draws its frame at that height, so
 * the page does not move when the chart appears.
 *
 *   <div class="qm-output qm-output--plotly"><div class="qm-output__chart">…</div></div>
 */
function PlotlyChart({ figure, height }: { figure: PlotlyFigure; height: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let live = true;
    let plotly: PlotlyLibrary | undefined;
    import('plotly.js/dist/plotly')
      .then((mod) => {
        // plotly.js's dist bundle is CommonJS: Vite gives it as the default export.
        plotly = ((mod as { default?: PlotlyLibrary }).default ?? mod) as PlotlyLibrary;
        if (!live) return;
        return plotly.newPlot(el, { ...figure, config: { ...figure.config, responsive: true } });
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
      plotly?.purge(el);
    };
  }, [figure]);
  if (failed) return <Pending kind="plotly" failed="This chart could not be drawn." />;
  return (
    <OutputFrame kind="plotly">
      <div ref={ref} className="qm-output__chart" style={{ height }} />
    </OutputFrame>
  );
}
