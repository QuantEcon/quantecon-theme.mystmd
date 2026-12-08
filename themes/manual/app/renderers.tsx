import { createElement } from 'react';
import type { GenericNode } from 'myst-common';
import { useXRefState, type NodeRenderer, type NodeRenderers } from '@myst-theme/providers';
import { MyST } from 'myst-to-react';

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

export const MANUAL_RENDERERS: NodeRenderers = {
  heading: Heading,
};
