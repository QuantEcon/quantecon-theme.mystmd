import { useBaseurl, useLinkProvider, withBaseurl } from '@myst-theme/providers';
import { isLink, type ManualNav, type NavLink } from '~/nav';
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
      <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path
          d="M6 3.5H3.5v9h9V10M9 3.5h3.5V7M12.5 3.5 7 9"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </svg>
    </a>
  );
}

/**
 * The contents rail: every page of the manual in toc order, under its toc
 * group's title, with the current page marked (`aria-current="page"`), and
 * any toc `url:` entry where it stands. The index leads, in a group without
 * a title. Below 900px wide it is a drawer that the header's menu button
 * opens (styles/shell.css).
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
  const baseurl = useBaseurl();
  return (
    <nav id={CONTENTS_ID} className="qm-rail" aria-label="Manual contents">
      {nav.groups.map((group, i) => {
        const titleId = group.title ? `${CONTENTS_ID}-${i}` : undefined;
        return (
          <div className="qm-nav-section" key={titleId ?? `lead-${i}`}>
            {group.title && (
              <p className="qm-nav-section__title" id={titleId}>
                {group.title}
              </p>
            )}
            <ul className="qm-nav-list" aria-labelledby={titleId}>
              {group.items.map((item, j) =>
                isLink(item) ? (
                  <li key={`link-${j}`}>
                    <ExternalLink link={item} onNavigate={onNavigate} />
                  </li>
                ) : (
                  <li key={item.slug}>
                    <Link
                      to={withBaseurl(item.path, baseurl)}
                      onClick={onNavigate}
                      {...({ 'aria-current': item.slug === slug ? 'page' : undefined } as object)}
                    >
                      {item.title}
                    </Link>
                  </li>
                ),
              )}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
