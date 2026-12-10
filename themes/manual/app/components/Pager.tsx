import { useLinkProvider } from '@myst-theme/providers';
import type { NavPage } from '~/nav';

/**
 * Links to the previous and next pages in toc order; the first and last
 * pages have one. Router links to the pages' paths: the router adds the
 * base URL.
 */
export function Pager({ prev, next }: { prev?: NavPage; next?: NavPage }) {
  const Link = useLinkProvider();
  if (!prev && !next) return null;
  return (
    <nav className="qm-pager" aria-label="Previous and next pages">
      {prev && (
        <Link to={prev.path} className="qm-pager__link qm-pager__prev">
          <span className="qm-pager__dir">Previous</span>
          {prev.title}
        </Link>
      )}
      {next && (
        <Link to={next.path} className="qm-pager__link qm-pager__next">
          <span className="qm-pager__dir">Next</span>
          {next.title}
        </Link>
      )}
    </nav>
  );
}
