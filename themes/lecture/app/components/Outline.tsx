import { useBaseurl, useLinkProvider, withBaseurl } from '@myst-theme/providers';
import { useHeaders } from '@myst-theme/site';
import classNames from 'classnames';
import { Clipboard, ClipboardCheck, ClipboardX } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import useScroll from '~/hooks/useScroll';
import { OutlineMenu } from './OutlineMenu';

export function BackToTop() {
  const isScrolled = useScroll(80);
  return (
    <div className="fixed bottom-0 left-0 right-0 col-screen not-prose simple-center-grid grid-gap">
      <div className="relative col-margin">
        <p
          className={classNames(
            'qe-back-to-top absolute bottom-0 font-semibold text-md z-[1000] transition-opacity ease-in-out duration-300',
            {
              'opacity-100': isScrolled,
              'opacity-0': !isScrolled,
            }
          )}
        >
          {/* Visible label: U+2191 + space + "Top". `aria-label` is kept
              deliberately -- `title` alone is announced inconsistently by
              screen readers, so the visible label can stay short without the
              accessible name going with it.
              A plain fragment link, not the provider `Link`: this control is
              rendered server-side, where the provider would resolve `#top`
              against the un-slashed SSR pathname rather than the slashed one
              the outline (built after mount) sees -- so on a static host that
              redirects to the slashed URL, "Top" would leave the document
              (301 + full reload) instead of scrolling. A bare `href="#top"`
              never needs path resolution. */}
          <a href="#top" title="Back to top" aria-label="Back to top">
            ↑ Top
          </a>
        </p>
      </div>
    </div>
  );
}

/**
 * The right-hand "On this page" panel -- pinned, scroll-tracking and nested:
 *
 *  - The current entry is chosen by `useActiveHeading` (the last heading whose
 *    top has passed 120px from the viewport top; the final one within 50px of
 *    the page bottom) rather than by `useHeaders`' own `activeId`. That id is
 *    computed from an IntersectionObserver pass against the theme's navbar
 *    offset, and in this theme the hook reads that offset as 0 (measured on the
 *    fixture: the topmost heading in the upper third wins, even one hidden
 *    under the navbar), so a fixed scroll offset is the more predictable rule.
 *  - Pinning is `position: fixed` in styles/quantecon.css (`.qe-outline`), not
 *    `sticky`: the wrapper is `self-start`, so a sticky child would have zero
 *    travel, and the grid declares no rows for it to span. `left`/`right` stay
 *    `auto`, so the panel keeps its static position in the margin track.
 *  - h2 to h4 nest into a tree of any depth, which collapses to the active
 *    branch: at the top of the page only the sections show, and a branch opens
 *    when the current entry is inside it. The rule runs at every level -- the
 *    current entry's own sub-list and those of all its ancestors are open --
 *    so a current h3 shows its h4s. Only the current entry is marked, at
 *    whatever depth it sits; its ancestors are open but unmarked. Past
 *    `max-height` the panel scrolls internally.
 *  - Enumerators come from the heading itself (`span.select-none`, "3.1"),
 *    plus the period the h1 uses -- never a number computed from the list
 *    index, which miscounts as soon as h3s are listed.
 *  - Each entry has a "Copy link to section" button beside its link, as the
 *    Sphinx panel has, but reachable from the keyboard and reporting both
 *    outcomes; see `Entry`. One polite live region, in the panel from the
 *    server render on, announces them.
 *  - The logo sits below the list and above "Powered by".
 *  - Below `xl` the panel's column is hidden, and `OutlineMenu` offers the
 *    same list, without the copy buttons, from a button on the toolbar.
 */
export function Outline({
  containerClassName,
  innerClassName,
}: {
  containerClassName?: string;
  innerClassName?: string;
}) {
  const Link = useLinkProvider();
  const baseurl = useBaseurl();
  // h2 to h4, the depths the Sphinx panel lists. `maxdepth` stays 3 because
  // upstream renumbers levels from the shallowest heading on the page and keeps
  // `level < maxdepth + 1`: with an h2 present, an h4 is level 3.
  const { headings } = useHeaders('main h2, main h3, main h4', 3);
  const currentId = useActiveHeading(headings);
  const tree = nest(headings);
  // The current entry's own sub-list and those of all its ancestors are open;
  // nothing else is.
  const open = openBranches(tree, currentId);
  // Each announcement is a new node in the live region, so copying the same
  // link twice is announced twice. The text is cleared once it has long been
  // spoken, so a reader who later moves through the panel does not meet a
  // stale "Copied link to …"; clearing it is not announced.
  const [status, setStatus] = useState({ text: '', count: 0 });
  const statusTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(statusTimer.current), []);
  const announce = useCallback((text: string) => {
    setStatus(({ count }) => ({ text, count: count + 1 }));
    window.clearTimeout(statusTimer.current);
    statusTimer.current = window.setTimeout(
      () => setStatus(({ count }) => ({ text: '', count })),
      STATUS_CLEAR_MS
    );
  }, []);
  return (
    <>
      <div className={classNames('relative self-start', containerClassName)}>
        <nav
          aria-label="On this page"
          className={classNames('qe-outline not-prose', innerClassName)}
        >
          {headings.length > 0 && (
            <>
              <p className="qe-outline__title">On this page</p>
              <Branches
                nodes={tree}
                depth={0}
                open={open}
                renderEntry={(heading) => (
                  <Entry heading={heading} currentId={currentId} Link={Link} announce={announce} />
                )}
              />
            </>
          )}
          <div className="qe-outline__logo">
            <img
              className="dark:hidden"
              src={withBaseurl('/logos/qe-logo.png', baseurl)}
              alt="QuantEcon Logo"
              width={100}
            />
            <img
              className="hidden dark:block"
              src={withBaseurl('/logos/quantecon-logo-transparent.png', baseurl)}
              alt="QuantEcon Logo (dark-mode)"
              width={100}
            />
          </div>
          <p className="qe-outline__powered">
            Powered by <a href="https://mystmd.org">MyST Markdown</a>
          </p>
          <p className="sr-only" role="status">
            {status.text && <span key={status.count}>{status.text}</span>}
          </p>
        </nav>
      </div>
      {headings.length > 0 && (
        <OutlineMenu>
          <Branches
            nodes={tree}
            depth={0}
            open={open}
            renderEntry={(heading) => (
              <Link
                to={`#${heading.id}`}
                data-heading={heading.id}
                aria-current={heading.id === currentId ? 'location' : undefined}
              >
                {entryLabel(heading)}
              </Link>
            )}
          />
        </OutlineMenu>
      )}
    </>
  );
}

type OutlineHeading = { id: string; title: string; level: number; element: HTMLElement };
type Branch = OutlineHeading & { children: Branch[] };

/**
 * Nests each heading under the nearest preceding shallower one, to any depth.
 * A heading with nothing shallower before it starts its own branch, so a page
 * whose first heading is an h3 still renders.
 */
function nest(headings: OutlineHeading[]): Branch[] {
  const tree: Branch[] = [];
  const ancestors: Branch[] = [];
  for (const h of headings) {
    const branch: Branch = { ...h, children: [] };
    while (ancestors.length > 0 && ancestors[ancestors.length - 1].level >= h.level) {
      ancestors.pop();
    }
    if (ancestors.length > 0) ancestors[ancestors.length - 1].children.push(branch);
    else tree.push(branch);
    ancestors.push(branch);
  }
  return tree;
}

/**
 * The ids whose sub-lists the panel opens: the current entry's and every
 * ancestor's, which is the rule the Sphinx panel's scrollspy applies at any
 * depth. Marking is separate -- only the current entry itself is marked.
 */
function openBranches(tree: Branch[], currentId?: string): Set<string> {
  const open = new Set<string>();
  if (!currentId) return open;
  const walk = (nodes: Branch[], ancestors: string[]): boolean =>
    nodes.some((node) => {
      if (node.id === currentId) {
        for (const id of [...ancestors, node.id]) open.add(id);
        return true;
      }
      return walk(node.children, [...ancestors, node.id]);
    });
  walk(tree, []);
  return open;
}

/**
 * What an entry shows: the heading's own enumerator ("3.1"), plus the period
 * the h1 uses, then its title; the bare title when the project sets no
 * numbering.
 */
function entryLabel(heading: OutlineHeading): string {
  const enumerator = heading.element.querySelector('span.select-none')?.textContent?.trim();
  return enumerator ? `${enumerator}. ${heading.title}` : heading.title;
}

/**
 * One level of the outline; renders its children recursively. The panel and
 * the toolbar's menu differ only in what `renderEntry` makes of a heading.
 */
function Branches({
  nodes,
  depth,
  open,
  renderEntry,
}: {
  nodes: Branch[];
  depth: number;
  open: Set<string>;
  renderEntry: (heading: OutlineHeading) => React.ReactNode;
}) {
  return (
    <ul className={depth === 0 ? 'qe-outline__list' : undefined}>
      {nodes.map((node) => (
        <li
          key={`outline-li-${node.id}`}
          className={classNames({
            'qe-outline__sub': depth > 0,
            'qe-outline__expanded': node.children.length > 0 && open.has(node.id),
          })}
        >
          {renderEntry(node)}
          {node.children.length > 0 && (
            <Branches
              nodes={node.children}
              depth={depth + 1}
              open={open}
              renderEntry={renderEntry}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

/** How long a copy's outcome shows on the button before it reverts. */
const COPY_FEEDBACK_MS = 1500;

/**
 * How long a copy's announcement stays in the live region: several times
 * what a screen reader takes to speak it, even queued behind the button's
 * own name.
 */
const STATUS_CLEAR_MS = 10_000;

/**
 * One entry: the link to the heading, then a button that copies the
 * section's URL. The button is a sibling of the link, never inside it, so it
 * is a real control in the tab order. styles/quantecon.css shows it only
 * while the entry is hovered, while it has keyboard focus, and while it
 * reports a copy. Copying leaves the page where it is: the URL comes from
 * `location` with only the fragment replaced, so it carries any base path and
 * the trailing slash a static host adds, and nothing navigates or scrolls.
 */
function Entry({
  heading,
  currentId,
  Link,
  announce,
}: {
  heading: OutlineHeading;
  currentId?: string;
  Link: ReturnType<typeof useLinkProvider>;
  announce: (text: string) => void;
}) {
  const label = entryLabel(heading);
  const [copied, setCopied] = useState<'copied' | 'failed' | undefined>(undefined);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async () => {
    const url = new URL(window.location.href);
    // The page's address without its query string, as the Sphinx icon copies
    // it: a query (a tracking parameter, say) is not the section's address.
    url.search = '';
    url.hash = heading.id;
    let outcome: 'copied' | 'failed';
    try {
      // Throws as well where there is no Clipboard API (an insecure origin).
      await navigator.clipboard.writeText(url.href);
      outcome = 'copied';
    } catch {
      outcome = 'failed';
    }
    setCopied(outcome);
    announce(
      outcome === 'copied' ? `Copied link to ${label}` : `Could not copy the link to ${label}`
    );
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(undefined), COPY_FEEDBACK_MS);
  };
  const Icon = copied === 'copied' ? ClipboardCheck : copied === 'failed' ? ClipboardX : Clipboard;
  return (
    <>
      <Link to={`#${heading.id}`} aria-current={heading.id === currentId ? 'location' : undefined}>
        {label}
      </Link>
      <button
        type="button"
        className="qe-outline__copy"
        aria-label="Copy link to section"
        title={
          copied === 'copied'
            ? 'Link copied'
            : copied === 'failed'
              ? 'Could not copy the link'
              : 'Copy link to section'
        }
        data-state={copied}
        onClick={copy}
      >
        <Icon aria-hidden="true" width={14} height={14} />
      </button>
    </>
  );
}

/** From quantecon-book-theme's `scrollspy.js`, as is `useActiveHeading`: a
 *  section is current once its heading has passed this many px from the top;
 *  the last section is forced current this close to the page bottom. */
const ACTIVATION_OFFSET_PX = 120;
const BOTTOM_THRESHOLD_PX = 50;

/**
 * The id of the heading the reader is in: the last heading whose top is at or
 * above the activation line, or the last heading of all once the page is
 * scrolled to its bottom. Nothing is current above the first heading.
 * Recomputed on scroll and resize, one read per animation frame.
 */
function useActiveHeading(headings: { id: string; element: HTMLElement }[]) {
  const [currentId, setCurrentId] = useState<string | undefined>(undefined);
  useEffect(() => {
    let frame = 0;
    const compute = () => {
      frame = 0;
      if (headings.length === 0) {
        setCurrentId(undefined);
        return;
      }
      const remaining =
        document.documentElement.scrollHeight - (window.scrollY + window.innerHeight);
      if (remaining <= BOTTOM_THRESHOLD_PX) {
        setCurrentId(headings[headings.length - 1].id);
        return;
      }
      let active: string | undefined;
      for (const h of headings) {
        if (h.element.getBoundingClientRect().top <= ACTIVATION_OFFSET_PX) active = h.id;
        else break;
      }
      setCurrentId(active);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(compute);
    };
    compute();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [headings]);
  return currentId;
}
