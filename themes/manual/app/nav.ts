/**
 * The manual's contents, derived once from the project manifest and shared by
 * the contents rail, the page header's eyebrow and the previous and next
 * links.
 *
 * mystmd flattens the `myst.yml` toc into `project.pages`, in reading order:
 * each group's title is an entry with a title and no slug, followed by the
 * group's pages. The index page is not in that list (it is `project.index`),
 * and mystmd requires it to be the toc's first entry, so it stands before
 * every group. Here it leads the contents in a group without a title.
 *
 * The manifest carries no title for the index page, so the caller passes its
 * name (pageName of the index page's frontmatter, loaded in app/root.tsx);
 * without one the index takes the project's title.
 *
 * Pages nested under another page are listed flat in their group: a manual's
 * contents are one level deep. A title nested inside a group starts a group
 * of its own, and a title with no pages under it is dropped.
 *
 * Plain TypeScript with no imports, so tests/unit runs it under `node --test`.
 */

/** A page in the contents. */
export type NavPage = {
  slug: string;
  /** Its path below the site's base URL: `/` for the index. */
  path: string;
  /** The page's name in the contents (`short_title`, else `title`). */
  title: string;
  /** The title of the toc group the page is in, if any. */
  group?: string;
};

/** A toc group: its title (none for the index's group) and its pages. */
export type NavGroup = { title?: string; pages: NavPage[] };

export type ManualNav = {
  groups: NavGroup[];
  /** Every page in reading order, the index first. */
  order: NavPage[];
};

type ManifestPage = { slug?: string; title?: string; short_title?: string };

type ProjectLike = { index?: string; title?: string; pages?: ManifestPage[] };

/** A page's name in the contents, as pageName (app/title.ts) gives it. */
const nameOf = (p: { title?: string; short_title?: string }) => (p.short_title || p.title || '').trim();

/** A slug's URL path, as myst-common's `slugToUrl` gives it: `a.b` is `a/b`, `a.index` is `a`. */
const urlOf = (slug: string) => slug.replace(/\.index$/, '').replace(/\./g, '/');

export function buildNav(project?: ProjectLike | null, indexTitle?: string): ManualNav {
  const groups: NavGroup[] = [];
  const lead: NavGroup = { pages: [] };
  groups.push(lead);
  if (project?.index) {
    lead.pages.push({ slug: project.index, path: '/', title: (indexTitle || project.title || '').trim() });
  }
  let current = lead;
  for (const entry of project?.pages ?? []) {
    if (!entry.slug) {
      current = { title: nameOf(entry) || undefined, pages: [] };
      groups.push(current);
      continue;
    }
    current.pages.push({
      slug: entry.slug,
      path: `/${urlOf(entry.slug)}`,
      title: nameOf(entry) || entry.slug,
      group: current.title,
    });
  }
  const kept = groups.filter((g) => g.pages.length > 0);
  return { groups: kept, order: kept.flatMap((g) => g.pages) };
}

/** The page with this slug, and the pages before and after it in reading order. */
export function locate(nav: ManualNav, slug?: string) {
  const at = slug ? nav.order.findIndex((p) => p.slug === slug) : -1;
  if (at < 0) return {};
  return { page: nav.order[at], prev: nav.order[at - 1], next: nav.order[at + 1] };
}
