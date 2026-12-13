/**
 * The page bar (app/components/PageBar.tsx): once a page's title has
 * scrolled up under the sticky header, a bar under the header names the
 * page, as the page header does: its contents group, then its title.
 *
 * Plain TypeScript with no imports, so tests/unit runs it under `node --test`.
 */

/** What the bar shows: the page's toc group, if it has one, and its title. */
export type PageBarText = { group?: string; title: string };

/**
 * The bar's words for a page, or nothing for a page that has no bar.
 *
 * - `title` is the page's frontmatter `title`, which the page header shows
 *   as its heading, and `group` the title of the toc group the page is in,
 *   which the page header shows as its eyebrow (app/nav.ts). A page in no
 *   group shows its title alone.
 * - The home page (the project's index) has no bar. It is the manual's front
 *   page, in no group, and its title is most often the manual's own name,
 *   which the header shows just above: a bar there would repeat the header.
 * - A page with no title has nothing to name, and no bar.
 */
export function pageBarOf(page: { title?: string; group?: string; home?: boolean }): PageBarText | undefined {
  const title = page.title?.trim();
  if (page.home || !title) return undefined;
  const group = page.group?.trim();
  return group ? { group, title } : { title };
}

/**
 * The title observer's `rootMargin`: the window less the sticky header, so
 * the title stops intersecting when it has gone up under the header.
 */
export function titleMargin(headerHeight: number): string {
  return `-${headerHeight}px 0px 0px 0px`;
}

/** What the bar reads from an IntersectionObserver entry for the title. */
type TitleEntry = {
  isIntersecting: boolean;
  boundingClientRect: { bottom: number };
  rootBounds: { top: number } | null;
};

/**
 * Whether the title has scrolled up under the header, from the observer's
 * entry for it: it is out of the window below the header (`titleMargin`),
 * and above it rather than below the foot of the window. Without the root's
 * bounds the header's foot is `headerHeight` from the top.
 */
export function titleGone(entry: TitleEntry, headerHeight: number): boolean {
  if (entry.isIntersecting) return false;
  const top = entry.rootBounds?.top ?? headerHeight;
  return entry.boundingClientRect.bottom <= top;
}
