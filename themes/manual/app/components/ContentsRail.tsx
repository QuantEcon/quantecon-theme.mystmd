import { useBaseurl, useLinkProvider, withBaseurl } from '@myst-theme/providers';
import type { ManualNav } from '~/nav';
import { CONTENTS_ID } from './Header';

/**
 * The contents rail: every page of the manual in toc order, under its toc
 * group's title, with the current page marked (`aria-current="page"`). The
 * index leads, in a group without a title. Below 900px wide it is a drawer
 * that the header's menu button opens (styles/shell.css).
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
              {group.pages.map((page) => (
                <li key={page.slug}>
                  <Link
                    to={withBaseurl(page.path, baseurl)}
                    onClick={onNavigate}
                    {...({ 'aria-current': page.slug === slug ? 'page' : undefined } as object)}
                  >
                    {page.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
