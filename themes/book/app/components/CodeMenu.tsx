import React, { useMemo } from 'react';
import { useSiteManifest } from '@myst-theme/providers';
import { codeLinks, sourceLink, type CodeIcon, type CodeLink, type CodeText } from '~/codeMenu';
import { Icon, SOURCE_ICON } from './BookShell';
import { Disclosure } from './Disclosure';

/** Angle brackets, `</>`, for the book's code: the menu's button and the website's source. */
export const CODE_ICON = 'M8 6l-6 6 6 6M16 6l6 6-6 6';
/** A notebook's cells, for a link to notebooks. */
const NOTEBOOK_ICON = 'M4 4h16v16H4zM4 9h16M9 9v11';
/** A box, for a package (PyPI). */
const PACKAGE_ICON = 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5';
/** A chain link, for any other site. */
const LINK_ICON =
  'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71';

/**
 * A row's icon path. A function, not a table: BookShell imports this module,
 * so SOURCE_ICON is not yet defined while this module first runs.
 */
function iconPath(icon: CodeIcon): string {
  switch (icon) {
    case 'notebook':
      return NOTEBOOK_ICON;
    case 'github':
      return SOURCE_ICON;
    case 'package':
      return PACKAGE_ICON;
    case 'source':
      return CODE_ICON;
    default:
      return LINK_ICON;
  }
}

/**
 * The links the book lists in its `code` site part (app/codeMenu.ts), in
 * order. With one or more, the cover's Code button and the masthead's `</>`
 * icon open a menu of them in place of the Source button and the GitHub
 * icon, and the drawer lists them; with none, those stay as they were.
 */
export function useCodeLinks(): CodeLink[] {
  const config: any = useSiteManifest();
  const mdast = config?.parts?.code?.mdast;
  return useMemo(() => codeLinks(mdast), [mdast]);
}

/** The menu's rows: the part's links, then the website's source when the book has one. */
function rows(links: CodeLink[], github?: string): CodeLink[] {
  const source = sourceLink(github);
  return source ? [...links, source] : links;
}

/** A description's runs, inline code in the mono face. */
function Description({ runs }: { runs: CodeText[] }) {
  return (
    <>
      {runs.map((run, i) =>
        run.code ? (
          <code key={i} className="qb-code-menu__code">
            {run.value}
          </code>
        ) : (
          <React.Fragment key={i}>{run.value}</React.Fragment>
        ),
      )}
    </>
  );
}

/**
 * The Code menu: the cover's Code button (`look="button"`) or the masthead's
 * `</>` icon (`look="icon"`), with a chevron, opening the book's code links.
 * Each row has its icon, by the link's host, in the accent, the link's title
 * over its description, and opens in a new tab, which its name says
 * ("Jupyter notebooks The book's code, on GitHub (opens in a new tab)").
 * The website's source, `project.github`, comes last, after a rule, its icon
 * muted. Following a link closes the menu, the focus back on its button.
 * Below 600px the masthead's menu gives way to the drawer's links
 * (CodeDrawerLinks).
 */
export function CodeMenu({ look, links, github }: { look: 'button' | 'icon'; links: CodeLink[]; github?: string }) {
  return (
    <Disclosure
      look={look}
      label="Code"
      icon={CODE_ICON}
      chevron
      closeOnLink
      className={look === 'icon' ? 'qb-masthead__link' : undefined}
      panelClassName="qb-code-panel"
    >
      <ul className="qb-code-menu">
        {rows(links, github).map((link, i) => (
          <li key={`${i}:${link.url}`} className={link.icon === 'source' ? 'qb-code-menu__source' : undefined}>
            <a className="qb-code-menu__item" href={link.url} target="_blank" rel="noreferrer">
              <Icon className="qb-code-menu__icon" d={iconPath(link.icon)} />
              <span className="qb-code-menu__text">
                <span className="qb-code-menu__title">{link.title}</span>
                {/* A space for the link's name; the column drops it from the layout. */}
                {link.description.length > 0 && ' '}
                {link.description.length > 0 && (
                  <span className="qb-code-menu__desc">
                    <Description runs={link.description} />
                  </span>
                )}
              </span>
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </Disclosure>
  );
}

/**
 * The drawer's code links, below 600px: each on its own line, a drawer link
 * with its icon and title, opening in a new tab, so none hides behind a
 * second tap. The row shows the title alone; its description is hidden text
 * in its name, as the menu's row has it ("Python package
 * quantecon-book-networks (opens in a new tab)"). The website's source comes
 * last, as in the menu.
 */
export function CodeDrawerLinks({ links, github }: { links: CodeLink[]; github?: string }) {
  return (
    <>
      {rows(links, github).map((link, i) => (
        <a
          key={`${i}:${link.url}`}
          className="qb-drawer__link qb-drawer__code"
          href={link.url}
          target="_blank"
          rel="noreferrer"
        >
          <Icon className="qb-num" d={iconPath(link.icon)} />
          <span>
            {link.title}
            {link.description.length > 0 && (
              <span className="sr-only"> {link.description.map((run) => run.value).join('')}</span>
            )}
            <span className="sr-only"> (opens in a new tab)</span>
          </span>
        </a>
      ))}
    </>
  );
}
