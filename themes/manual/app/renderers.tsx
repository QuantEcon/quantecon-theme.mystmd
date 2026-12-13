import { createElement, useId, type CSSProperties, type ReactNode } from 'react';
import type { GenericNode } from 'myst-common';
import {
  useIsScrollable,
  useLinkProvider,
  useXRefState,
  type NodeRenderer,
  type NodeRenderers,
} from '@myst-theme/providers';
import { CodeBlock, DEFAULT_RENDERERS, Details, MyST } from 'myst-to-react';
import { OUTPUT_RENDERERS } from '@myst-theme/jupyter';
import { holdsText, listStart, opensWithStrong, tableSections } from './blocks';
import { calloutOf } from './callouts';
import { cardParts, gridColumnClasses, isBoldLine, isPathGrid, opensInNewTab } from './cards';
import { ExternalArrow } from './components/ExternalArrow';
import { Output } from './components/Output';
import { diagramParts, isDiagramFigure } from './diagrams';
import { prefixSvg } from './svg';

/** The stock renderer for a node type, which a theme renderer falls back to. */
function stock(type: string): NodeRenderer {
  return (DEFAULT_RENDERERS[type] as { base: NodeRenderer }).base;
}
const StockContainer = stock('container');
const StockImage = stock('image');
const StockGrid = stock('grid');
const StockTableCell = stock('tableCell');
const StockBlock = stock('block');
/** The shared notebook renderer's figure, for a figure of a notebook's output. */
const NotebookFigure = OUTPUT_RENDERERS.container as NodeRenderer;

/**
 * Headings with the manual's section anchor: a `#` after the text of each
 * level-2 and level-3 heading, linking to the heading, shown on hover or
 * focus (styles/document.css). It is a plain fragment link, so it works
 * without scripts and the browser scrolls to the heading below the sticky
 * header (`scroll-margin-top`).
 *
 * The heading text stays in a `heading-text` span, as in the stock renderer,
 * and the id is the stock renderer's (`html_id`, else the identifier), which
 * app/outline.ts reads from the same nodes. Inside a cross-reference preview
 * the anchor is left out, as the stock renderer leaves out its own.
 */
const Heading: NodeRenderer = ({ node, className }) => {
  const { enumerator, depth } = node as GenericNode & { depth: number };
  const id: string | undefined = node.html_id || node.identifier || node.key;
  const { inCrossRef } = useXRefState();
  const anchored = (depth === 2 || depth === 3) && !!id && !inCrossRef;
  return createElement(
    `h${depth}`,
    { id, className },
    <>
      {enumerator && <span className="qm-heading-number">{enumerator} </span>}
      <span className="heading-text">
        <MyST ast={node.children} />
      </span>
      {anchored && (
        <a className="qm-heading-anchor" href={`#${id}`} aria-label="Link to this section">
          #
        </a>
      )}
    </>,
  );
};

/**
 * An admonition as the manual's callout (styles/callouts.css):
 *
 *   <aside class="qm-callout qm-callout--note" data-family="accent">
 *     <div class="qm-callout__title">
 *       <span class="qm-callout__pill">Note</span>
 *       <span class="qm-callout__name">…the author's title…</span>
 *     </div>
 *     <div class="qm-callout__body">…</div>
 *   </aside>
 *
 * app/callouts.ts decides the kind, its family and what the title row
 * shows. `:class: dropdown` makes the callout a native <details> whose
 * <summary> is the title row, which every dropdown has, open when the
 * author sets `:open:`. A labelled callout carries its label as its id, so
 * a cross-reference lands on it; inside a cross-reference preview the id
 * is left out, as it is already on the page.
 */
const Callout: NodeRenderer = ({ node, className }) => {
  const { inCrossRef } = useXRefState();
  const callout = calloutOf(node);
  const id = inCrossRef ? undefined : callout.id;
  const cls = ['qm-callout', `qm-callout--${callout.kind}`, ...callout.classes, className]
    .filter(Boolean)
    .join(' ');
  const row = (callout.pill || callout.title) && (
    <>
      {callout.pill && <span className="qm-callout__pill">{callout.pill}</span>}
      {callout.title && (
        <span className="qm-callout__name">
          <MyST ast={callout.title as GenericNode[]} />
        </span>
      )}
    </>
  );
  const body = (
    <div className="qm-callout__body">
      <MyST ast={callout.body as GenericNode[]} />
    </div>
  );
  if (callout.dropdown) {
    return (
      <details id={id} className={cls} data-family={callout.family} open={callout.open}>
        {row && <summary className="qm-callout__title">{row}</summary>}
        {body}
      </details>
    );
  }
  return (
    <aside id={id} className={cls} data-family={callout.family}>
      {row && <div className="qm-callout__title">{row}</div>}
      {body}
    </aside>
  );
};

/**
 * A list, as the stock renderer draws it, with two additions to an ordered
 * list:
 *
 *   - one that starts at another number than 1 carries the number before
 *     its first item as `--qm-ol-offset`. A step list (styles/blocks.css)
 *     draws its own numbered markers with a CSS counter, which the `start`
 *     attribute does not move, and starts its counter there;
 *   - it has `role="list"`. A step list hides its items' markers
 *     (`list-style: none`), and WebKit then stops exposing an <ol> outside
 *     a <nav> as a list unless it has the role, so a screen reader would
 *     not announce the list or each step's position in it. On a list that
 *     shows its markers the role is the one it already has.
 */
const List: NodeRenderer = ({ node, className }) => {
  if (!node.ordered) {
    return (
      <ul id={node.html_id} className={className}>
        <MyST ast={node.children} />
      </ul>
    );
  }
  const start = listStart(node);
  const style = start === 1 ? undefined : ({ '--qm-ol-offset': start - 1 } as CSSProperties);
  return (
    <ol role="list" start={start} id={node.html_id} className={className} style={style}>
      <MyST ast={node.children} />
    </ol>
  );
};

/**
 * A list item, as the stock renderer draws it (a task-list item keeps its
 * checkbox). An item whose text opens with bold text is marked
 * `qm-li--titled`: in a step list, that bold text is the step's title, set
 * on a line of its own (styles/blocks.css).
 */
const ListItem: NodeRenderer = ({ node, className }) => {
  const task = node.checked != null;
  const cls = [className, task && 'task-list-item', opensWithStrong(node) && 'qm-li--titled']
    .filter(Boolean)
    .join(' ');
  return (
    <li className={cls || undefined}>
      {task && <input type="checkbox" className="task-list-item-checkbox" defaultChecked={node.checked} />}
      <MyST ast={node.children} />
    </li>
  );
};

/**
 * A table in the manual's frame (styles/blocks.css), which scrolls sideways
 * when the table is wider than the column:
 *
 *   <div class="qm-table">
 *     <table><thead>…header rows…</thead><tbody>…</tbody></table>
 *   </div>
 *
 * The header rows (app/blocks.ts) go in a <thead>; the stock renderer puts
 * every row in the <tbody>. While the table overflows the frame, the frame
 * is a named region in the tab order, as the stock wrapper is, so a
 * keyboard can scroll it.
 */
const Table: NodeRenderer = ({ node, className }) => {
  const { ref, isScrollable } = useIsScrollable<HTMLDivElement>();
  const { head, body } = tableSections(node);
  const cls = [node.class, className].filter(Boolean).join(' ');
  return (
    <div
      ref={ref}
      className="qm-table"
      tabIndex={isScrollable ? 0 : undefined}
      role={isScrollable ? 'region' : undefined}
      aria-label={isScrollable ? 'Scrollable table' : undefined}
    >
      <table className={cls || undefined} style={node.style}>
        {head.length > 0 && (
          <thead>
            <MyST ast={head as GenericNode[]} />
          </thead>
        )}
        <tbody>
          <MyST ast={body as GenericNode[]} />
        </tbody>
      </table>
    </div>
  );
};

/**
 * A table cell as the stock renderer draws it, with the class
 * `qm-cell--text` when it holds text rather than a short value
 * (app/blocks.ts). On a phone a text cell's column keeps a minimum width
 * (styles/blocks.css); the stock markup cannot tell a sentence from a
 * number, a key or a code token.
 */
const TableCell: NodeRenderer = ({ node, className }) => {
  const cls = [holdsText(node) && 'qm-cell--text', className].filter(Boolean).join(' ');
  return <StockTableCell node={node} className={cls || undefined} />;
};

/**
 * A code block in the manual's frame (styles/blocks.css): the stock
 * CodeBlock, with its filename bar, line numbers, emphasised lines, copy
 * button and highlighter, without the stock renderer's shadow, tint and
 * left border, and with the class `qm-code`. `:visibility: hide` and
 * `remove` work as they do in the stock renderer.
 */
const Code: NodeRenderer = ({ node, className }) => {
  const cls = ['qm-code', node.visibility === 'remove' && 'hidden', node.class, className]
    .filter(Boolean)
    .join(' ');
  const block = (
    <CodeBlock
      identifier={node.html_id}
      value={node.value || ''}
      lang={node.lang}
      filename={node.filename}
      emphasizeLines={node.emphasizeLines}
      showLineNumbers={node.showLineNumbers}
      startingLineNumber={node.startingLineNumber}
      shadow={false}
      background={false}
      border={false}
      className={cls}
    />
  );
  return node.visibility === 'hide' ? <Details title="Source">{block}</Details> : block;
};

/**
 * A figure with the class `diagram` (styles/diagrams.css), as the stock
 * renderer draws a figure, except that inside a cross-reference preview it
 * leaves out its id, as the figure is already on the page. A figure of a
 * notebook cell's output, from a notebook (`source.kind`), is the shared
 * notebook renderer's, as in the lecture and book themes. Every other
 * figure, table or code container is the stock renderer's.
 */
const Figure: NodeRenderer = ({ node, className }) => {
  const { inCrossRef } = useXRefState();
  if (node.source?.kind === 'Notebook') return <NotebookFigure node={node} className={className} />;
  if (!isDiagramFigure(node)) return <StockContainer node={node} className={className} />;
  const cls = [node.kind && `fig-${node.kind}`, node.subcontainer && 'subcontainer', node.class, className]
    .filter(Boolean)
    .join(' ');
  return (
    <figure id={inCrossRef ? undefined : node.html_id || node.identifier || node.key} className={cls}>
      <MyST ast={node.children} />
    </figure>
  );
};

/**
 * An image, as the stock renderer draws it, unless it is a diagram whose
 * SVG the page loader placed inline (app/diagrams.ts):
 *
 *   <div class="qm-diagram"><svg role="img" aria-label="…">…</svg></div>
 *
 * In a cross-reference preview of another project, whose tree the browser
 * fetches from that project's site, the markup did not pass through this
 * site's sanitiser, so every image is the stock renderer's.
 *
 * Each copy of the markup takes an id prefix of its own from React's
 * useId, which the server and the browser agree on, so two diagrams, two
 * copies of one, or a diagram and its cross-reference preview never share
 * an id. The SVG keeps its scale on a narrow screen and scrolls sideways
 * inside the frame; while it does, the frame is a named region in the tab
 * order, as a scrolling table's is, so a keyboard can scroll it.
 */
const Image: NodeRenderer = ({ node, className }) => {
  const parts = diagramParts(node, useXRefState());
  if (!parts) return <StockImage node={node} className={className} />;
  return <InlineDiagram parts={parts} />;
};

function InlineDiagram({ parts }: { parts: string[] }) {
  const prefix = `qm${useId().replace(/[^\w-]/g, '')}-`;
  const { ref, isScrollable } = useIsScrollable<HTMLDivElement>();
  return (
    <div
      ref={ref}
      className="qm-diagram"
      tabIndex={isScrollable ? 0 : undefined}
      role={isScrollable ? 'region' : undefined}
      aria-label={isScrollable ? 'Scrollable diagram' : undefined}
      dangerouslySetInnerHTML={{ __html: prefixSvg(parts, prefix) }}
    />
  );
}

/**
 * A card (`{card}`) as the manual draws it (styles/cards.css), with the
 * stock card's parts and links but none of its utility classes:
 *
 *   <a class="qm-card" href="…">           (a <div> when it has no link)
 *     <div class="qm-card__header">…</div>
 *     <div class="qm-card__body">
 *       <div class="qm-card__title">…the card's title…</div>
 *       <p class="qm-card__name"><strong>…</strong></p>
 *       <p>…the rest of its text…</p>
 *     </div>
 *     <div class="qm-card__footer">…</div>
 *   </a>
 *
 * The header and footer are <div>s where the stock card has <header> and
 * <footer>: inside the article, Chromium gives a <header> the role
 * `sectionheader` and leaves its text out of the name of the link around
 * it, so a linked card's header would not be read with the card.
 *
 * A paragraph that is bold text alone (app/cards.ts) is marked
 * `qm-card__name`: the card's second name, set at the text size where the
 * card's other text is small and muted. With `:link:` the whole card is
 * the link, as in the stock renderer: a page of the site through the
 * router, and an external address or a file in a new tab. A card that
 * opens in a new tab says so, as the shell's links out of the site do:
 * the arrow after its title, and "(opens in a new tab)", hidden on screen,
 * last in the link's text, so at the end of its accessible name. The card
 * keeps its `:class:`, which the stock renderer drops.
 */
const Card: NodeRenderer = ({ node, className }) => {
  const { header, body, footer } = cardParts(node);
  const newTab = opensInNewTab(node);
  const cls = ['qm-card', node.class, className].filter(Boolean).join(' ');
  const parts = (
    <>
      {header && (
        <div className="qm-card__header">
          <MyST ast={header.children as GenericNode[]} />
        </div>
      )}
      <div className="qm-card__body">
        {body.map((child) =>
          child.type === 'cardTitle' ? (
            <div key={child.key as string} className="qm-card__title">
              <MyST ast={child.children as GenericNode[]} />
              {newTab && <ExternalArrow />}
            </div>
          ) : (
            <MyST
              key={child.key as string}
              ast={child as GenericNode}
              className={isBoldLine(child) ? 'qm-card__name' : undefined}
            />
          ),
        )}
      </div>
      {footer && (
        <div className="qm-card__footer">
          <MyST ast={footer.children as GenericNode[]} />
        </div>
      )}
      {newTab && <span className="qm-visually-hidden"> (opens in a new tab)</span>}
    </>
  );
  if (!node.url) return <div className={cls}>{parts}</div>;
  return (
    <CardLink url={node.url} newTab={newTab} className={cls}>
      {parts}
    </CardLink>
  );
};

/** The stock card's link: a page of the site through the router, or in a new tab (app/cards.ts). */
function CardLink({
  url,
  newTab,
  className,
  children,
}: {
  url: string;
  newTab: boolean;
  className: string;
  children: ReactNode;
}) {
  const Link = useLinkProvider();
  if (newTab) {
    return (
      <a href={url} className={className} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  return (
    <Link to={url} prefetch="intent" className={className}>
      {children}
    </Link>
  );
}

/**
 * A grid (`{grid}`), as the stock renderer draws it, with the columns its
 * author set, unless it has the class `path` (app/cards.ts): a reading
 * path, whose cards are steps to take in order. A path is an ordered list
 * of them, with the stock grid's classes and columns:
 *
 *   <ol class="myst-grid grid grid-cols-1 md:grid-cols-2 … path" role="list">
 *     <li>…a card…</li>
 *   </ol>
 *
 * so a screen reader announces a list of so many items and each step's
 * place in it. The "Step 1" label each card shows is generated by
 * styles/cards.css from a counter over the list's items, for the eye
 * only: it is left out of the link's accessible name, as the list's
 * position says the same. The explicit role keeps the list a list in
 * Safari, which drops the role of a list drawn without markers.
 */
const Grid: NodeRenderer = ({ node, className }) => {
  if (!isPathGrid(node)) return <StockGrid node={node} className={className} />;
  const cls = ['myst-grid grid', gridColumnClasses(node.columns), node.class, className]
    .filter(Boolean)
    .join(' ');
  return (
    <ol className={cls} role="list">
      {(node.children ?? []).map((child: GenericNode) => (
        <li key={child.key}>
          <MyST ast={child} />
        </li>
      ))}
    </ol>
  );
};

/**
 * A notebook cell, a `block` of kind `notebook-code` (a code cell, from a
 * notebook or a `{code-cell}`) or `notebook-content` (a notebook's Markdown
 * cell), with its blocks drawn straight into the page, as the stock
 * renderer draws a cell with no id, so that the body's spacing
 * (styles/document.css) runs through a notebook as through a page written
 * in Markdown. A cell with an id, as every cell of an `.ipynb` file has and
 * a labelled code cell does, keeps it on an empty anchor before its blocks,
 * which takes no room, as their margins collapse through it:
 *
 *   <div id="cell-04" class="qm-cell-anchor"></div>…the cell's code and outputs…
 *
 * Inside a cross-reference preview the anchor is left out, as the cell is
 * already on the page. A cell with a class, or one hidden in a dropdown
 * (`visibility: hide`), is the stock renderer's, in its own `div`.
 */
const NotebookCell: NodeRenderer = ({ node, className }) => {
  const { inCrossRef } = useXRefState();
  const own = node.class || (typeof node.data?.class === 'string' && node.data.class);
  if (own || className || node.visibility === 'hide') return <StockBlock node={node} className={className} />;
  if (node.visibility === 'remove') return null;
  const id: string | undefined = node.html_id || node.identifier;
  return (
    <>
      {id && !inCrossRef && <div id={id} className="qm-cell-anchor" />}
      <MyST ast={node.children} />
    </>
  );
};

export const MANUAL_RENDERERS: NodeRenderers = {
  heading: Heading,
  admonition: Callout,
  list: List,
  listItem: ListItem,
  table: Table,
  tableCell: TableCell,
  code: Code,
  container: Figure,
  image: Image,
  card: Card,
  grid: Grid,
  block: { 'block[kind=notebook-code],block[kind=notebook-content]': NotebookCell },
  // A notebook cell's outputs (./components/Output.tsx).
  output: Output,
};
