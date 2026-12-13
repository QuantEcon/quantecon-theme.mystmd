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
  const foot = useHeaderFoot();

  // Observed again on a new page, whose title the router may reuse, and
  // when the header's foot moves.
  useEffect(() => {
    const target = watch.current;
    if (!target || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => setShown(titleGone(entries[entries.length - 1], foot)),
      { rootMargin: titleMargin(foot) },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [watch, group, title, foot]);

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

/**
 * Where the sticky header ends, in px from the top of the window, as it is
 * drawn: `--qm-header-h` is in rem, so it grows with the reader's default
 * font size, and the safe-area inset sits above it. HEADER_HEIGHT, the
 * height at a 16px root, stands in until the header has been measured, and
 * a ResizeObserver measures it again when its size changes.
 */
function useHeaderFoot(): number {
  const [foot, setFoot] = useState(HEADER_HEIGHT);
  useEffect(() => {
    const header = document.querySelector<HTMLElement>('.qm-header');
    if (!header) return;
    const measure = () => setFoot(Math.round(header.getBoundingClientRect().bottom));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);
  return foot;
}
