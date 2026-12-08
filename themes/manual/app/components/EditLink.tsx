import { editUrlOf } from '~/editUrl';
import { ExternalArrow } from './ExternalArrow';

/**
 * The page's "Edit this page" link, at the foot of the article: a plain
 * link to the page's frontmatter `edit_url`, as written (app/editUrl.ts).
 * It leaves the site, so it opens in a new tab and carries the arrow, as
 * the contents rail's links out of the site do. A page without an edit URL
 * has no link and no footer.
 */
export function EditLink({ frontmatter }: { frontmatter?: { edit_url?: unknown } }) {
  const url = editUrlOf(frontmatter);
  if (!url) return null;
  return (
    <footer className="qm-doc-footer">
      <a href={url} target="_blank" rel="noreferrer">
        Edit this page
        <span className="qm-visually-hidden"> (opens in a new tab)</span>
        <ExternalArrow />
      </a>
    </footer>
  );
}
