import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import type { OutlineEntry } from '~/outline';
import { ContentsRail } from './ContentsRail';
import { Footer } from './Footer';
import { Header } from './Header';
import { Outline } from './Outline';
import { StatusChip } from './StatusChip';
import { useManualNav } from './useManualNav';

/** The id of the main content, the skip link's target. */
export const MAIN_ID = 'main';

/**
 * Below this width (px) the contents rail is a drawer (styles/shell.css,
 * `max-width: 899px`).
 */
const DRAWER_BELOW = 900;

/**
 * The page shell around every page: a skip link, the sticky header, then
 * the contents rail, the main column and the on-page outline side by side,
 * then the footer. When the site's `noindex` option covers every page, the
 * main column starts with the "In development" chip below 900px wide,
 * where the header has no room for it (./StatusChip.tsx).
 *
 * Below 900px wide the rail is a drawer under the header. While it is open
 * the page behind it does not scroll and cannot be reached with the
 * keyboard. Escape closes it and returns focus to the menu button, unless a
 * layer over it, such as the search dialog, takes the Escape; following
 * one of its links, or widening the window to 900px or more, closes it too.
 */
export function ManualShell({
  slug,
  outline = [],
  children,
}: {
  /** The current page's slug, marked in the rail. */
  slug?: string;
  /** The page's level-2 headings, for the outline. */
  outline?: OutlineEntry[];
  children: ReactNode;
}) {
  const nav = useManualNav();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();

  const close = useCallback(() => setOpen(false), []);
  useEffect(close, [pathname, close]);

  useEffect(() => {
    if (!open) return;
    document.body.classList.add('qm-nav-open');
    // An Escape that a layer over the drawer has handled (the search dialog
    // marks it handled) is that layer's alone. The menu button is in the
    // sticky header, always in view, so giving it focus scrolls nothing: the
    // page stays where the reader left it.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      setOpen(false);
      menuButton.current?.focus({ preventScroll: true });
    };
    const wide = window.matchMedia(`(min-width: ${DRAWER_BELOW}px)`);
    const onWide = () => wide.matches && setOpen(false);
    document.addEventListener('keydown', onKey);
    wide.addEventListener('change', onWide);
    return () => {
      document.body.classList.remove('qm-nav-open');
      document.removeEventListener('keydown', onKey);
      wide.removeEventListener('change', onWide);
    };
  }, [open]);

  // The main column takes focus, so the next Tab starts from the text; the
  // URL keeps no `#main`. Without scripts the plain link does the same.
  const skipToMain = (event: MouseEvent<HTMLAnchorElement>) => {
    const main = document.getElementById(MAIN_ID);
    if (!main) return;
    event.preventDefault();
    main.focus({ preventScroll: true });
    main.scrollIntoView();
  };

  return (
    <>
      <a className="qm-skip-link" href={`#${MAIN_ID}`} onClick={skipToMain}>
        Skip to content
      </a>
      <Header menuOpen={open} onMenu={() => setOpen(!open)} menuButtonRef={menuButton} />
      <div className="qm-shell" data-nav-open={open ? '' : undefined}>
        <ContentsRail nav={nav} slug={slug} onNavigate={close} />
        <main id={MAIN_ID} className="qm-main" tabIndex={-1} inert={open || undefined}>
          <StatusChip place="main" />
          {children}
        </main>
        <Outline entries={outline} />
      </div>
      <Footer inert={open || undefined} />
    </>
  );
}
