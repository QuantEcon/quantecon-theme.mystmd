import { createElement } from 'react';
import type { GenericNode } from 'myst-common';
import { useXRefState, type NodeRenderer, type NodeRenderers } from '@myst-theme/providers';
import { MyST } from 'myst-to-react';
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

export const MANUAL_RENDERERS: NodeRenderers = {
  heading: Heading,
  admonition: Callout,
};
