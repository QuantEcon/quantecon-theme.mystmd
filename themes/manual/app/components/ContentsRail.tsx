import { useEffect, useRef, useState, type MouseEvent, type SyntheticEvent } from 'react';
import { useBaseurl, useLinkProvider, useSiteManifest } from '@myst-theme/providers';
import { groupOf, isLink, openGroups, type ManualNav, type NavLink } from '~/nav';
import { railLogo } from '~/railLogo';
import type { ManualOptions } from '~/types';
import { ExternalArrow } from './ExternalArrow';
import { CONTENTS_ID } from './Header';
import { RailLogo } from './RailLogo';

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
 * browser loads the page anew. A click on a group's title row writes it, and
 * so does the rail when it opens the current page's group. The first rail in
 * a page load reads it only once it has hydrated, so its first render
 * matches the server's; a rail mounted after that (the router mounts a new
 * one when it moves to or from the index page, which has a route of its
 * own) starts from it (`hydrated`). Storage that cannot be read or written,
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

/** Whether a rail has hydrated in this page load (see the storage above). */
let hydrated = false;

/** `start`, with the reader's stored choices over it, and the current page's group open. */
function withChoices(nav: ManualNav, start: boolean[], choices: Record<string, boolean>, current: number) {
  return nav.groups.map((group, i) => {
    const chosen = group.title ? choices[groupKey(i, group.title)] : undefined;
    return i === current || (typeof chosen === 'boolean' ? chosen : start[i]);
  });
}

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
 * (`readChoices`), and moving to a page in a closed group opens it and keeps
 * it open.
 *
 * When the site sets a `logo`, it ends the rail, centred (./RailLogo.tsx),
 * and stays in sight at the rail's foot while the contents scroll above it.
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
  const logo = railLogo(options);

  const baseurl = useBaseurl();

  // The first rail of a page load starts as the server renders it: the
  // site's choice and the current page's group. A later one starts from the
  // reader's choices too.
  const [open, setOpen] = useState<boolean[]>(() => {
    const start = openGroups(nav, slug, option);
    return hydrated ? withChoices(nav, start, readChoices(baseurl), groupOf(nav, slug)) : start;
  });
  const details = useRef<(HTMLDetailsElement | null)[]>([]);

  // Once the first rail has hydrated: a group the reader opened or closed
  // before then, which the browser changed and React did not, is their
  // choice and is kept; then the choices kept from earlier pages.
  useEffect(() => {
    const first = !hydrated;
    hydrated = true;
    if (!first) return;
    const next = withChoices(nav, open, readChoices(baseurl), groupOf(nav, slug));
    nav.groups.forEach((group, i) => {
      const element = details.current[i];
      if (group.title && element && element.open !== open[i]) {
        writeChoice(baseurl, groupKey(i, group.title), element.open);
        next[i] = element.open;
      }
    });
    if (next.some((isOpen, i) => isOpen !== open[i])) setOpen(next);
    // Once, when the rail first appears: `open` is then the state it
    // rendered. The effect below then opens the current page's group, as
    // always.
  }, []);

  // Moving to a page in a closed group opens it, and keeps it open for the
  // pages that follow; a group the reader opened stays open.
  useEffect(() => {
    const current = groupOf(nav, slug);
    const title = nav.groups[current]?.title;
    if (current < 0 || !title) return;
    writeChoice(baseurl, groupKey(current, title), true);
    setOpen((prev) => (prev[current] ? prev : prev.map((isOpen, i) => isOpen || i === current)));
  }, [nav, slug, baseurl]);

  // A click on a title row, or Enter or Space on it, is the reader's choice:
  // the browser is about to open or close the group, so it is kept as the
  // opposite of what the group is now.
  const onChoose = (title: string, i: number) => (event: MouseEvent<HTMLElement>) => {
    const group = event.currentTarget.parentElement as HTMLDetailsElement | null;
    if (group) writeChoice(baseurl, groupKey(i, title), !group.open);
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
    <nav id={CONTENTS_ID} className={logo ? 'qm-rail qm-rail--logo' : 'qm-rail'} aria-label="Manual contents">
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
            ref={(element) => {
              details.current[i] = element;
            }}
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
      {logo && <RailLogo logo={logo} />}
    </nav>
  );
}
