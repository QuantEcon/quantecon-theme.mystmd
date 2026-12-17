import React, { useMemo } from 'react';
import type { GenericParent } from 'myst-common';
import { MyST } from 'myst-to-react';
import { printEditionLabel, splitPrintEdition } from '~/printEdition';
import { Icon } from './BookShell';

/** An arrow out of a box: a link that leaves the book. */
export const EXTERNAL_ICON = 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5';

/**
 * The printed book, a card under the cover's buttons (site part
 * `print_edition`, app/printEdition.ts): a label ("The printed book", or the
 * site's `print_edition_label`), the part's prose as written, and the list
 * of links at its end as buy buttons, the first filled in ink and the rest
 * outlined. The label is the card's heading and names it. Each buy link
 * leaves the book, so it opens in a new tab and says so in its name, "Buy
 * from Cambridge (opens in a new tab)", as the cover's Source button does.
 * Without the part, nothing.
 */
export function PrintEdition({ part, label }: { part?: GenericParent; label?: string }) {
  const edition = useMemo(() => splitPrintEdition(part), [part]);
  if (!edition) return null;
  return (
    <section className="qb-print" aria-labelledby="qb-print-label">
      <h2 className="qb-eyebrow qb-print__label" id="qb-print-label">
        {printEditionLabel(label)}
      </h2>
      {edition.prose.length > 0 && (
        <div className="qb-print__text">
          <MyST ast={edition.prose} />
        </div>
      )}
      {edition.links.length > 0 && (
        <ul className="qb-print__buy">
          {edition.links.map((link, i) => (
            <li key={i}>
              <a
                className={`qb-btn ${i === 0 ? 'qb-btn--ink' : 'qb-btn--ghost'}`}
                href={link.url}
                target="_blank"
                rel="noreferrer"
              >
                <MyST ast={link.children} />
                <span className="sr-only"> (opens in a new tab)</span>
                <Icon d={EXTERNAL_ICON} />
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
