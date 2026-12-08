/**
 * The page's edit URL, for its "Edit this page" link: the frontmatter
 * `edit_url` as mystmd gives it, unchanged, when that is a non-empty
 * string; otherwise none.
 *
 * mystmd sets `edit_url` on each page from the project's `github` (the
 * page's file on the repository's default branch), unless the project or
 * the page sets it, and `edit_url: null` turns it off. The theme builds no
 * URL of its own, so a page whose `edit_url` mystmd left unset or null has
 * no link.
 *
 * Plain TypeScript with no imports, so tests/unit runs it under `node --test`.
 */
export function editUrlOf(frontmatter?: { edit_url?: unknown } | null): string | undefined {
  const url = frontmatter?.edit_url;
  return typeof url === 'string' && url.trim() !== '' ? url : undefined;
}
