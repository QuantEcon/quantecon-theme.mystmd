import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { GenericNode } from 'myst-common';
import { useBaseurl, useIsScrollable, useXRefState, type NodeRenderer } from '@myst-theme/providers';
import { OUTPUT_RENDERERS } from '@myst-theme/jupyter';
import { fromOtherSite } from '~/diagrams';
import {
  chartConfig,
  chartLayout,
  imageSrc,
  planOutput,
  plainText,
  plotlyTitle,
  preparedOutput,
  type MimeEntry,
  type PlotlyFigure,
} from '~/outputs';

/** The shared renderer's output, for a stream, an error and plain text. */
const SharedOutput = OUTPUT_RENDERERS.output as NodeRenderer;

/**
 * One output of a notebook cell, in the manual's frame (styles/outputs.css):
 *
 *   <div class="qm-output qm-output--stream">…the output…</div>
 *
 * app/outputs.ts decides who draws it. A stream, an error and plain text
 * are the shared renderer's, given only the MIME types it draws as plain
 * HTML, so it never loads thebe-core. An image is an <img>. HTML and a
 * Plotly chart are drawn from what the page loader prepared for the output
 * (app/outputs.server.ts): HTML sanitised on the server, a chart's figure.
 * Where it prepared nothing to draw, or the tree came from another site,
 * the output's plain text is drawn instead, if it has any.
 *
 * While the output is wider than the frame, the frame scrolls sideways and
 * is a named region in the tab order, as a scrolling table's is, so a
 * keyboard can scroll it.
 */
export const Output: NodeRenderer = ({ node, className }) => {
  const xref = useXRefState();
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
      return <TextOutput node={node} data={plan.data} />;
    case 'image':
    case 'svg': {
      const src = imageSrc(plan.entry, plan.kind === 'svg' ? 'image/svg+xml' : plan.type);
      if (!src) return null;
      return (
        <OutputFrame kind={plan.kind}>
          <img src={src} alt={plan.alt} />
        </OutputFrame>
      );
    }
    case 'html':
    case 'plotly': {
      const prepared = preparedOutput(node, fromOtherSite(xref));
      if (prepared?.kind === 'html') {
        return (
          <OutputFrame kind="html">
            <div className="qm-output__html" dangerouslySetInnerHTML={{ __html: prepared.html }} />
          </OutputFrame>
        );
      }
      if (prepared?.kind === 'plotly')
        return <PlotlyChart figure={prepared.figure} height={prepared.height} />;
      if (prepared?.kind === 'failed') return <Note kind="plotly">This chart could not be drawn.</Note>;
      // Nothing prepared to draw: the output's plain text, if it has any.
      const text = plainText(node.jupyter_data?.data);
      return text ? <TextOutput node={node} data={text} /> : null;
    }
    case 'invalid':
      // The shared renderer reports an output it cannot read.
      return <SharedOutput node={node} className={className} />;
    default:
      return null;
  }
};

/** The output's plain text, drawn by the shared renderer from only that MIME type. */
function TextOutput({ node, data }: { node: GenericNode; data: Record<string, MimeEntry> }) {
  return (
    <OutputFrame kind="text">
      <SharedOutput node={{ ...node, jupyter_data: { ...node.jupyter_data, data } }} />
    </OutputFrame>
  );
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

/** A short note in an output's frame, where it could not be drawn. */
function Note({ kind, children }: { kind: string; children: ReactNode }) {
  return (
    <OutputFrame kind={kind}>
      <p className="qm-output__note">{children}</p>
    </OutputFrame>
  );
}

type PlotlyLibrary = {
  newPlot(el: HTMLElement, figure: PlotlyFigure): Promise<unknown>;
  purge(el: HTMLElement): void;
};

/**
 * A Plotly chart, drawn in the browser with plotly.js from the site's own
 * files: the theme's plotly.js, which loads only on a page with a chart,
 * and, for a map, the topojson files the site serves (chartConfig), framed
 * as plotly.js 2 and 3 frame it (chartLayout). It fills the column's width,
 * resizing with the window, at the figure's own height. The server draws its
 * frame at that height, so the page does not move when the chart appears. A
 * chart with a title is an image named by it.
 *
 *   <div class="qm-output qm-output--plotly"><div class="qm-output__chart">…</div></div>
 */
function PlotlyChart({ figure, height }: { figure: PlotlyFigure; height: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const baseurl = useBaseurl() ?? '';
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
        return plotly.newPlot(el, {
          ...figure,
          layout: chartLayout(figure.layout),
          config: chartConfig(figure.config, baseurl),
        });
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
      plotly?.purge(el);
    };
  }, [figure, baseurl]);
  const title = plotlyTitle(figure);
  if (failed) return <Note kind="plotly">This chart could not be drawn.</Note>;
  return (
    <OutputFrame kind="plotly">
      <div
        ref={ref}
        className="qm-output__chart"
        style={{ height }}
        role={title ? 'img' : undefined}
        aria-label={title}
      />
    </OutputFrame>
  );
}
