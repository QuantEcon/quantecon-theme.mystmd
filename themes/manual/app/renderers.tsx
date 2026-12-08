import { createElement, type CSSProperties } from 'react';
import type { GenericNode } from 'myst-common';
import { useIsScrollable, useXRefState, type NodeRenderer, type NodeRenderers } from '@myst-theme/providers';
import { CodeBlock, Details, MyST } from 'myst-to-react';
import { listStart, opensWithStrong, tableSections } from './blocks';
import { calloutOf } from './callouts';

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

export const MANUAL_RENDERERS: NodeRenderers = {
  heading: Heading,
  admonition: Callout,
  list: List,
  listItem: ListItem,
  table: Table,
  code: Code,
};
