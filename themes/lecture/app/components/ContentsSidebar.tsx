import type { Heading } from '@myst-theme/common';
import { getProjectHeadings } from '@myst-theme/common';
import { useLinkProvider, useProjectManifest, useSiteManifest } from '@myst-theme/providers';
import { slugToUrl } from 'myst-common';
import { useEffect } from 'react';
import { usePage } from '@quantecon/theme-common/components/PageProvider';
import { TOC_HEADING_ID, TOC_POPOVER_ID } from './contentsDrawer';
import { PERSISTENT_DRAWER_SCRIPT, usePersistentDrawer } from './persistentDrawer';

type StrictHeading = Omit<Heading, 'level'> & { level: number };
type HeadingGroup = StrictHeading[];

/**
 * `aria-current="page"` for the entry of the page being read. Matched on the
 * page's slug, not the URL: the slug is the same under `myst start`, on a
 * static build (where the URL carries a trailing slash) and under a base URL,
 * and it is in the loader data, so the server HTML carries the attribute
 * before hydration. `.qe-toc` styles the entry from it (styles/app.css).
 *
 * Only a page the drawer lists can be marked. The home page (left out as
 * level 'index') and pages below the drawer's two levels (cut by
 * `level < 3`) get no mark, and no ancestor is marked in their place: an
 * ancestor mark (`aria-current="true"`, with a look of its own) waits on the
 * open question of how a marked entry should look.
 */
function ariaCurrent(heading: StrictHeading, pageSlug?: string) {
  return heading.slug && heading.slug === pageSlug ? ('page' as const) : undefined;
}

function Section({ group, pageSlug }: { group: HeadingGroup; pageSlug?: string }) {
  const Link = useLinkProvider();
  return (
    <ul>
      {group.map((heading) => (
        <li
          className="my-[6px] font-light text-qetext-light dark:text-qetext-dark opacity-80 dark:bg-opacity-100"
          key={heading.slug ?? heading.title}
        >
          {heading.slug ? (
            <Link to={`/${slugToUrl(heading.slug)}`} aria-current={ariaCurrent(heading, pageSlug)}>
              {heading.enumerator ? `${heading.enumerator}. ` : ''}
              {heading.title}
            </Link>
          ) : (
            <span>
              {heading.enumerator ? `${heading.enumerator}. ` : ''}
              {heading.title}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * Closes the drawer when a modal dialog opens.
 *
 * A popover lives in the browser's top layer, which paints above every
 * z-indexed element — including the search dialog's backdrop (`z-[1000]`) and
 * panel. Light dismiss does not help: it fires on pointerdown, and the search
 * hotkey (Cmd/Ctrl+K) is a keydown, so the drawer would stay open above the
 * modal, un-dimmed, with its links dead under the dialog's pointer-events lock.
 *
 * Radix portals the dialog into a container appended directly to <body>, so a
 * shallow childList observer on <body> is enough — no subtree walk on every
 * mutation. Any `role="dialog"` counts: a modal opening over an open drawer is
 * wrong regardless of which dialog it is.
 */
function useCloseOnDialogOpen(popoverId: string) {
  useEffect(() => {
    const drawer = document.getElementById(popoverId);
    if (!drawer || typeof drawer.hidePopover !== 'function') return;
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (!(node instanceof Element)) continue;
          if (node.matches('[role="dialog"]') || node.querySelector('[role="dialog"]')) {
            drawer.hidePopover(); // no-op when already closed
            return;
          }
        }
      }
    });
    observer.observe(document.body, { childList: true });
    return () => observer.disconnect();
  }, [popoverId]);
}

/**
 * Scrolls the current page's entry into view when the drawer opens.
 *
 * The drawer is its own scroll container (`.qe-toc` is `overflow-y: auto`)
 * and opens at the top, so on a long series the marked entry can start below
 * the fold. On the popover's `toggle` to open, the drawer's `scrollTop` moves
 * by just enough to show the entry (the "nearest" edge). Only the drawer's
 * own scroll is set, so the page behind cannot move, which `scrollIntoView`
 * does not promise: it may scroll every scrolling ancestor. The jump is
 * instant, so there is no motion to reduce. Without JavaScript the drawer
 * opens at the top.
 *
 * A drawer already open when the page mounts is revealed then: the
 * `persistent_sidebar` script reopens it while the page is parsing, so its
 * `toggle` comes before this listener exists. An open drawer is revealed
 * again when the page changes under it, since it stays open across a
 * client-side navigation and no `toggle` fires.
 */
function useRevealCurrentOnOpen(popoverId: string, pageSlug: string | undefined) {
  useEffect(() => {
    const drawer = document.getElementById(popoverId);
    if (!drawer) return;
    const reveal = () => {
      const current = drawer.querySelector('[aria-current="page"]');
      if (!current) return;
      // The scrollport is the drawer's padding box, measured in the viewport.
      const top = drawer.getBoundingClientRect().top + drawer.clientTop;
      const bottom = top + drawer.clientHeight;
      const entry = current.getBoundingClientRect();
      if (entry.top < top) drawer.scrollTop += entry.top - top;
      else if (entry.bottom > bottom) drawer.scrollTop += entry.bottom - bottom;
    };
    const onToggle = (event: Event) => {
      if ((event as ToggleEvent).newState === 'open') reveal();
    };
    drawer.addEventListener('toggle', onToggle);
    if (isPopoverOpen(drawer)) reveal();
    return () => drawer.removeEventListener('toggle', onToggle);
  }, [popoverId, pageSlug]);
}

/** Whether a popover is showing; false where `:popover-open` is not known. */
function isPopoverOpen(el: HTMLElement): boolean {
  try {
    return el.matches(':popover-open');
  } catch {
    return false;
  }
}

export function ContentsSidebar() {
  useCloseOnDialogOpen(TOC_POPOVER_ID);
  const pageSlug = usePage()?.slug;
  useRevealCurrentOnOpen(TOC_POPOVER_ID, pageSlug);
  const restoreScript = usePersistentDrawer();
  const config = useSiteManifest();
  const project = useProjectManifest();
  const Link = useLinkProvider();

  if (!config) return null;

  const contents = getProjectHeadings(config, project?.slug, {
    addGroups: false,
  });

  const headings = (contents ?? [])
    ?.filter((heading): heading is StrictHeading => heading.level !== 'index')
    .filter((heading) => heading.level < 3)
    .reduce<(StrictHeading | HeadingGroup)[]>(
      (acc, heading, idx) => {
        if (idx === 0) {
          return [heading];
        } else if (heading.level === 1) {
          return [...acc, heading];
        }
        const last = acc[acc.length - 1];
        const item = heading;
        if (Array.isArray(last)) {
          last.push(item);
          return acc;
        } else {
          return [...acc, [item]];
        }
      },
      [] as (StrictHeading | HeadingGroup)[]
    );

  return (
    // A popover: the browser owns the open/closed state, so there is none in
    // React and the drawer works before hydration. All presentation lives in
    // `.qe-toc` (styles/app.css).
    // With `persistent_sidebar`, the script at the end may switch `popover` to
    // "manual" before hydration, hence `suppressHydrationWarning`.
    <div
      id={TOC_POPOVER_ID}
      popover="auto"
      className="qe-toc"
      suppressHydrationWarning={restoreScript}
    >
      {/* A styled div, not a heading: the drawer precedes every page's <h1>
          in DOM order, so an <h2> here would invert heading-order navigation
          whenever the drawer is open. */}
      <div id={TOC_HEADING_ID} className="mb-4 text-lg font-bold">
        Contents
      </div>
      {/* Labelled by the title above, not a second `aria-label` — the toggle
          is already named "Table of contents"; don't repeat it here. */}
      <nav aria-labelledby={TOC_HEADING_ID}>
        {headings?.map((headingOrGroup) => {
          if (Array.isArray(headingOrGroup))
            return (
              <Section
                key={headingOrGroup[0].slug ?? headingOrGroup[0].title}
                group={headingOrGroup}
                pageSlug={pageSlug}
              />
            );
          // A top-level entry with a slug is a real page (e.g. a flat TOC) and
          // must be navigable; without one it is a pure grouping title.
          return (
            <p
              className="mt-5 mb-4 text-lg font-semibold text-qetext-light dark:text-qetext-dark"
              key={headingOrGroup.slug ?? headingOrGroup.title}
            >
              {headingOrGroup.slug ? (
                <Link
                  to={`/${slugToUrl(headingOrGroup.slug)}`}
                  aria-current={ariaCurrent(headingOrGroup, pageSlug)}
                >
                  {headingOrGroup.title}
                </Link>
              ) : (
                headingOrGroup.title
              )}
            </p>
          );
        })}
      </nav>
      {restoreScript && <script dangerouslySetInnerHTML={{ __html: PERSISTENT_DRAWER_SCRIPT }} />}
    </div>
  );
}
