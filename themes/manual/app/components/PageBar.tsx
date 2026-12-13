import { useEffect, useState, type RefObject } from 'react';
import { titleGone, titleMargin, type PageBarText } from '~/pageBar';
import { HEADER_HEIGHT } from './Header';

/**
 * The page bar: a slim bar under the sticky header, over the reading column,
 * that names the page once its title has scrolled up under the header: the
 * page's contents group, as the eyebrow names it, then its title, as
 * "REVIEWING A LECTURE › How a review round works", or the title alone on a
 * page in no group (app/pageBar.ts). It hides again when the title is back
 * in view.
 *
 * An IntersectionObserver watches the title (`title`), so nothing reads the
 * layout as the page scrolls. The bar is in the server render, hidden, and
 * takes no room in the page, so the text does not move when it shows or
 * hides, and without scripts it never shows (styles/shell.css). It repeats
 * the page header's words, so it is hidden from assistive technology, and
 * it holds nothing to click or focus.
 */
export function PageBar({ group, title, watch }: PageBarText & { watch: RefObject<HTMLElement | null> }) {
  const [shown, setShown] = useState(false);

  // Observed again on a new page, whose title the router may reuse.
  useEffect(() => {
    const target = watch.current;
    if (!target || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => setShown(titleGone(entries[entries.length - 1], HEADER_HEIGHT)),
      { rootMargin: titleMargin(HEADER_HEIGHT) },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [watch, group, title]);

  return (
    <div className="qm-page-bar" aria-hidden="true" data-shown={shown ? '' : undefined}>
      <span className="qm-page-bar__line">
        {group && (
          <>
            <span className="qm-page-bar__group">{group}</span>
            <span className="qm-page-bar__sep">›</span>
          </>
        )}
        <span className="qm-page-bar__title">{title}</span>
      </span>
    </div>
  );
}
