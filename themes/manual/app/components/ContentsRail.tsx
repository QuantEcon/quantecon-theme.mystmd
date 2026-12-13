import { useEffect, useState, type MouseEvent, type SyntheticEvent } from 'react';
import { useBaseurl, useLinkProvider, useSiteManifest } from '@myst-theme/providers';
import { groupOf, isLink, openGroups, type ManualNav, type NavLink } from '~/nav';
import type { ManualOptions } from '~/types';
import { ExternalArrow } from './ExternalArrow';
import { CONTENTS_ID } from './Header';

/**
 * A toc `url:` entry: a plain link out of the site, which opens in a new tab
 * unless the toc says `open_in_same_tab`, marked with an arrow as the stock
 * theme's contents mark one.
 */
function ExternalLink({ link, onNavigate }: { link: NavLink; onNavigate: () => void }) {
  const newTab = !link.sameTab;
  return (
    <a
      href={link.url}
      className="qm-nav-external"
      onClick={onNavigate}
      {...(newTab ? { target: '_blank', rel: 'noreferrer' } : {})}
    >
      <span>
        {link.title}
        {newTab && <span className="qm-visually-hidden"> (opens in a new tab)</span>}
      </span>
      <ExternalArrow />
    </a>
  );
}

/** The chevron at the end of a group's title row: it points right, and down while the group is open. */
function Chevron() {
  return (
    <svg className="qm-nav-group__chevron" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path
        d="M6 3.5 10.5 8 6 12.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

/**
 * The groups the reader has opened or closed, kept in the tab's session
 * storage under one key for each site (its base URL), so that their choices
 * hold as they move between pages, whether the router moves them or the
 * browser loads the page anew. Only a toggle in the browser writes it, and
 * it is read only after the page has hydrated, so a page's first render in
 * the browser matches the server's. Storage that cannot be read or written,
 * as in some private windows, holds nothing.
 */
const storeKey = (baseurl: string | undefined) => `qm-contents-open:${baseurl ?? ''}`;

function readChoices(baseurl: string | undefined): Record<string, boolean> {
  try {
    const value = JSON.parse(window.sessionStorage.getItem(storeKey(baseurl)) ?? '{}');
    return value && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
}

function writeChoice(baseurl: string | undefined, key: string, open: boolean) {
  try {
    const choices = readChoices(baseurl);
    choices[key] = open;
    window.sessionStorage.setItem(storeKey(baseurl), JSON.stringify(choices));
  } catch {
    // Nothing is kept; the groups start as the site sets them.
  }
}

const groupKey = (i: number, title: string) => `${i}:${title.trim().toLowerCase()}`;

/**
 * The contents rail: every page of the manual in toc order, under its toc
 * group's title, with the current page marked (`aria-current="page"`), and
 * any toc `url:` entry where it stands. The index leads, in a group without
 * a title. Below 900px wide it is a drawer that the header's menu button
 * opens (styles/shell.css).
 *
 * Each titled group is a `<details>`, opened and closed by its title row,
 * which ends with a chevron and, while the group is closed, its number of
 * entries. Which groups start open is `openGroups` in app/nav.ts: every
 * group, unless the site's `contents_open` option lists some, and always
 * the current page's. The server renders that, so it holds without
 * scripts, where the browser opens and closes the groups itself. In the
 * browser, the reader's own choices hold as they move between pages
 * (`readChoices`), and moving to a page in a closed group opens it.
 */
export function ContentsRail({
  nav,
  slug,
  onNavigate,
}: {
  nav: ManualNav;
  /** The current page's slug. */
  slug?: string;
  /** Called when a link is followed, to close the drawer. */
  onNavigate: () => void;
}) {
  const Link = useLinkProvider();
  const config = useSiteManifest();
  const options: ManualOptions = (config as any)?.options ?? {};
  const option = options.contents_open;

  const baseurl = useBaseurl();

  // As the server renders it: the site's choice and the current page's group.
  const [open, setOpen] = useState<boolean[]>(() => openGroups(nav, slug, option));

  // Once hydrated, the reader's own choices, kept from earlier pages.
  useEffect(() => {
    const choices = readChoices(baseurl);
    setOpen((prev) => {
      const next = nav.groups.map((group, i) => {
        const chosen = group.title ? choices[groupKey(i, group.title)] : undefined;
        return typeof chosen === 'boolean' ? chosen : prev[i];
      });
      return next.some((isOpen, i) => isOpen !== prev[i]) ? next : prev;
    });
    // Read once, when the rail first appears; the effect below then opens
    // the current page's group, whatever the reader chose for it.
  }, []);

  // A page in a closed group opens it; a group the reader opened stays open.
  useEffect(() => {
    const current = groupOf(nav, slug);
    setOpen((prev) => (current < 0 || prev[current] ? prev : prev.map((isOpen, i) => isOpen || i === current)));
  }, [nav, slug]);

  // A click on a title row, or Enter or Space on it, is the reader's choice:
  // the browser is about to open or close the group, so it is kept as the
  // opposite of what the group is now.
  const onChoose = (title: string, i: number) => (event: MouseEvent<HTMLElement>) => {
    const details = event.currentTarget.parentElement as HTMLDetailsElement | null;
    if (details) writeChoice(baseurl, groupKey(i, title), !details.open);
  };

  // The browser has opened or closed the group, for the reader or because
  // React changed `open`; React's state follows it, and does not set `open`
  // back.
  const onToggle = (i: number) => (event: SyntheticEvent<HTMLDetailsElement>) => {
    const now = event.currentTarget.open;
    setOpen((prev) => (prev[i] === now ? prev : prev.map((isOpen, j) => (j === i ? now : isOpen))));
  };

  const list = (items: ManualNav['groups'][number]['items'], titleId?: string) => (
    <ul className="qm-nav-list" aria-labelledby={titleId}>
      {items.map((item, j) =>
        isLink(item) ? (
          <li key={`link-${j}`}>
            <ExternalLink link={item} onNavigate={onNavigate} />
          </li>
        ) : (
          <li key={item.slug}>
            {/* A router link: the router adds the base URL. */}
            <Link
              to={item.path}
              onClick={onNavigate}
              {...({ 'aria-current': item.slug === slug ? 'page' : undefined } as object)}
            >
              {item.title}
            </Link>
          </li>
        ),
      )}
    </ul>
  );

  return (
    <nav id={CONTENTS_ID} className="qm-rail" aria-label="Manual contents">
      {nav.groups.map((group, i) => {
        if (!group.title) {
          return (
            <div className="qm-nav-section" key={`lead-${i}`}>
              {list(group.items)}
            </div>
          );
        }
        const titleId = `${CONTENTS_ID}-${i}`;
        return (
          <details
            className="qm-nav-section qm-nav-group"
            key={titleId}
            open={open[i] ?? true}
            onToggle={onToggle(i)}
          >
            <summary className="qm-nav-group__summary" onClick={onChoose(group.title, i)}>
              <span className="qm-nav-section__title" id={titleId}>
                {group.title}
              </span>
              {/* Shown only while the group is closed; the summary says
                  whether it is open to assistive technology. */}
              <span className="qm-nav-group__count" aria-hidden="true">
                {group.items.length}
              </span>
              <Chevron />
            </summary>
            {list(group.items, titleId)}
          </details>
        );
      })}
    </nav>
  );
}
