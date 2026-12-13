/**
 * The manual's contents, derived once from the project manifest and shared by
 * the contents rail, the page header's eyebrow and the previous and next
 * links.
 *
 * mystmd flattens the `myst.yml` toc into `project.pages`, in reading order,
 * each entry with its depth in the toc as `level` (1 at the top): a toc title
 * is an entry with a title and neither slug nor url, followed by the entries
 * under it, one level deeper; a toc `url:` is an entry with a url and no
 * slug. The index page is not in that list (it is `project.index`), and
 * mystmd requires it to be the toc's first entry, so it stands before every
 * group. Here it leads the contents in a group without a title.
 *
 * The manifest carries no title for the index page, so the caller passes its
 * name (pageName of the index page's frontmatter, loaded in app/root.tsx);
 * without one the index takes the project's title.
 *
 * The contents are one level deep: each toc title starts a group, nested or
 * not, and pages nested under another page are listed flat in their group.
 * An entry at or above a title's level is no longer under that title. The
 * entries that follow a group but are under no title, or under the title of
 * an enclosing group, are listed in a group without a title, up to the next
 * title. A page's group (its eyebrow) is the innermost title it is under. A
 * group with nothing in it is dropped.
 *
 * A toc `url:` is listed as a link where it stands; the previous and next
 * links skip it.
 *
 * Plain TypeScript with no imports, so tests/unit runs it under `node --test`.
 */

/** A page in the contents. */
export type NavPage = {
  slug: string;
  /** Its path below the site's base URL, `/` for the index: a router link adds the base. */
  path: string;
  /** The page's name in the contents (`short_title`, else `title`). */
  title: string;
  /** The title of the toc group the page is in, if any. */
  group?: string;
};

/** A toc `url:` entry: a link out of the manual. */
export type NavLink = {
  url: string;
  /** Its `title`, else the URL itself. */
  title: string;
  /** `open_in_same_tab` in the toc; otherwise it opens in a new tab. */
  sameTab?: boolean;
};

export type NavItem = NavPage | NavLink;

/** A group of the contents: its toc title (none for an untitled group) and what is listed in it. */
export type NavGroup = { title?: string; items: NavItem[] };

export type ManualNav = {
  groups: NavGroup[];
  /** Every page in reading order, the index first. */
  order: NavPage[];
};

type ManifestPage = {
  slug?: string;
  url?: string;
  open_in_same_tab?: boolean;
  title?: string;
  short_title?: string;
  level?: number;
};

type ProjectLike = { index?: string; title?: string; pages?: ManifestPage[] };

/** A toc title the entries being read are under. */
type OpenTitle = { title?: string; level: number };

export const isLink = (item: NavItem): item is NavLink => 'url' in item;

/** A page's name in the contents, as pageName (app/title.ts) gives it. */
const nameOf = (p: { title?: string; short_title?: string }) => (p.short_title || p.title || '').trim();

/** A slug's URL path, as myst-common's `slugToUrl` gives it: `a.b` is `a/b`, `a.index` is `a`. */
const urlOf = (slug: string) => slug.replace(/\.index$/, '').replace(/\./g, '/');

export function buildNav(project?: ProjectLike | null, indexTitle?: string): ManualNav {
  const groups: NavGroup[] = [];
  // The toc titles the entry being read is under, outermost first.
  const open: OpenTitle[] = [];
  // The group being filled, and the innermost title its entries are under.
  let current: NavGroup = { items: [] };
  let under: OpenTitle | undefined;
  groups.push(current);
  if (project?.index) {
    current.items.push({ slug: project.index, path: '/', title: (indexTitle || project.title || '').trim() });
  }
  for (const entry of project?.pages ?? []) {
    // mystmd gives every entry a level; one without is taken as top level.
    const level = entry.level ?? 1;
    while (open.length > 0 && open[open.length - 1].level >= level) open.pop();
    if (!entry.slug && !entry.url) {
      under = { title: nameOf(entry) || undefined, level };
      open.push(under);
      current = { title: under.title, items: [] };
      groups.push(current);
      continue;
    }
    const parent = open[open.length - 1];
    if (parent !== under) {
      under = parent;
      current = { items: [] };
      groups.push(current);
    }
    if (!entry.slug) {
      const url = entry.url as string;
      current.items.push({ url, title: nameOf(entry) || url, ...(entry.open_in_same_tab ? { sameTab: true } : {}) });
      continue;
    }
    current.items.push({
      slug: entry.slug,
      path: `/${urlOf(entry.slug)}`,
      title: nameOf(entry) || entry.slug,
      group: parent?.title,
    });
  }
  const kept = groups.filter((g) => g.items.length > 0);
  return { groups: kept, order: kept.flatMap((g) => g.items.filter((item): item is NavPage => !isLink(item))) };
}

/** The page with this slug, and the pages before and after it in reading order. */
export function locate(nav: ManualNav, slug?: string) {
  const at = slug ? nav.order.findIndex((p) => p.slug === slug) : -1;
  if (at < 0) return {};
  return { page: nav.order[at], prev: nav.order[at - 1], next: nav.order[at + 1] };
}

/**
 * Which groups of the contents start open, as one flag for each of
 * `nav.groups`, from the `contents_open` site option and the current page.
 *
 * - `option` is the option's value: a list of toc group titles. The CLI
 *   turns a single string into a list of one, and a bare string here counts
 *   as one title too. A title matches a group's as written, after trimming
 *   and ignoring case. Blank items and items that are not strings are
 *   skipped.
 * - With no title to match (no option, or none usable), every group is
 *   open, as before the option existed.
 * - Otherwise the listed groups are open, and so, always, is the group
 *   holding the page with the slug `slug`, so a reader sees where they are.
 * - A group without a title, such as the index's, cannot be closed, and is
 *   always open.
 */
export function openGroups(nav: ManualNav, slug: string | undefined, option: unknown): boolean[] {
  const items = typeof option === 'string' ? [option] : Array.isArray(option) ? option : [];
  const listed = new Set(
    items
      .filter((item): item is string => typeof item === 'string' && item.trim() !== '')
      .map((item) => item.trim().toLowerCase()),
  );
  const current = groupOf(nav, slug);
  return nav.groups.map(
    (group, i) => !group.title || listed.size === 0 || listed.has(group.title.trim().toLowerCase()) || i === current,
  );
}

/** The index in `nav.groups` of the group holding the page with this slug, or -1. */
export function groupOf(nav: ManualNav, slug: string | undefined): number {
  if (slug === undefined) return -1;
  return nav.groups.findIndex((group) => group.items.some((item) => !isLink(item) && item.slug === slug));
}
