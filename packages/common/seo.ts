/**
 * Social / SEO meta tags: the OpenGraph and Twitter card tags this theme adds
 * on top of what @myst-theme/site's `getMetaTagsForArticle` already produces
 * (title, description, keywords, og:title/description/url/image,
 * twitter:card/creator/title/description/image/alt).
 *
 * What upstream's set leaves out, sets differently, or emits where it never
 * renders:
 *
 *   og:type        "website" on every page, lecture pages included. "article"
 *                  would be the usual choice for a page with a byline, but it
 *                  commits to `article:published_time` / `author` / `section`
 *                  metadata the lectures do not carry, and the deployed sites
 *                  declare "website" throughout
 *   og:site_name   the site title
 *   og:url         upstream needs an `origin`, which the routes never had.
 *                  It comes from the `site_url` option; `site.domains` would
 *                  be the natural source, but the CLI's site manifest does
 *                  not carry it, so it is only a fallback should that change.
 *                  Built by `pageUrl`, the same function as the canonical
 *                  link, so the two cannot disagree
 *   canonical      a `<link>`, not a meta tag, but built from the same URL
 *   prev / next    `<link>`s to the page's neighbours in the project's order,
 *                  which upstream computes for its footer and never puts in
 *                  the head
 *   og:image       `og_logo_url` when the page has no thumbnail, made absolute
 *                  against the site origin: a social scraper cannot resolve a
 *                  root-relative path
 *   twitter:image  `twitter_logo_url` when set, even over a page thumbnail;
 *                  otherwise the og:image
 *   twitter:card   "summary" whenever `twitter` is set, in place of upstream's
 *                  own card type
 *   twitter:site   upstream puts it in the root route's meta, which React Router
 *                  replaces with the article route's, so it never renders
 *   og:locale      from `current_language`, when set
 *
 * Pure TypeScript with no React; tests/unit/seo.test.mjs runs it under
 * `node --test` with type stripping like the other helpers.
 */
import type { FooterLinks, Heading } from '@myst-theme/common';
import type { MetaDescriptor } from 'react-router';

export interface SeoSiteOptions {
  site_url?: string;
  twitter?: string;
  og_logo_url?: string;
  twitter_logo_url?: string;
  current_language?: string;
}

export interface SeoInput {
  /** `site.domains` from myst.yml, if the manifest ever carries it; `options.site_url` is the real source. */
  domains?: string[];
  /** Site title, for og:site_name. */
  siteTitle?: string;
  /** The page's own image, if any (thumbnail); site-level images fill in. */
  pageImage?: string;
  /** The page's public URL, from `pageUrl`; og:url is omitted without one. */
  url?: string;
  options?: SeoSiteOptions;
}

export interface PageUrlInput {
  /** Site origin, from `siteOrigin`. Without it there is no public URL. */
  origin?: string;
  /** The page's render-time path, which may or may not carry the base URL. */
  pathname: string;
  /** The site's base URL, if it has one. */
  baseurl?: string;
  /** `project.slug`, on a site whose projects are not at the site root. */
  projectSlug?: string;
  /** `project.index`: the slug whose page the project's root serves. */
  indexSlug?: string;
}

/**
 * The base URL in the one shape the rest of the app can append to: trimmed,
 * with any trailing slashes removed, and undefined when there is nothing left.
 *
 * `BASE_URL` is written by whoever deploys the site, so `/lecture-wasm/` is as
 * likely as `/lecture-wasm`, and every consumer joins it to a path that already
 * starts with a slash. Normalising once here keeps the doubled separator out of
 * a head link's href and out of every link the base-URL provider builds.
 * Undefined rather than `''` for an empty value, so `baseurl && ...` guards
 * still tell absent from present.
 */
export function normalizeBaseurl(value?: string): string | undefined {
  const base = (value ?? '').trim().replace(/\/+$/, '');
  return base || undefined;
}

type SitePathOptions = Pick<PageUrlInput, 'baseurl' | 'projectSlug' | 'indexSlug'>;

/**
 * Takes a page's site-relative path, with no base URL: `/`, `/<slug>` or
 * `/<project>/<slug>`, as the manifest and the footer links name it. A path
 * that already carries the base would get it twice, so `pageUrl` strips it
 * from the router's path first.
 *
 * Returns the path the site serves the page at, with the base URL and a
 * trailing slash. The canonical link, og:url, sitemap.xml's entries and the
 * prev / next links all name pages through this, so the two rules below apply
 * to all of them.
 *
 * The home page resolves to the project's root, also when it is named by the
 * index slug's own path (as older mystmd static exports rendered it): that URL
 * is not served as a page of its own, so naming it would point at a 404.
 *
 * Every path takes the trailing-slash form, which is what the export writes
 * (`<slug>/index.html`) and what a host redirects the slashless form to; a
 * path taken straight from the router or the manifest would name a redirect.
 */
function servedPath(path: string, { baseurl, projectSlug, indexSlug }: SitePathOptions): string {
  const base = normalizeBaseurl(baseurl) ?? '';
  const slug = trim(path);

  // The project's root, which serves the index page. Rendered at the index
  // slug -- under the project's own slug when it has one -- the page is
  // still the root's index.html, and the slug's own URL is not served at
  // all.
  const project = trim(projectSlug ?? '');
  const home = [project, indexSlug].filter(Boolean).join('/');
  let tail: string;
  if (slug === '') tail = '/';
  else if (indexSlug && slug === home) tail = project ? `/${project}/` : '/';
  else tail = `/${slug}/`;
  return `${base}${tail}`;
}

/**
 * The page's public URL, from its render-time path. The canonical link and
 * og:url are both built here, so they cannot drift apart.
 *
 * Returns undefined when the site sets no `site_url`, as Sphinx emits nothing
 * without `html_baseurl`.
 */
export function pageUrl({ origin, pathname, ...site }: PageUrlInput): string | undefined {
  if (!origin) return undefined;
  const base = normalizeBaseurl(site.baseurl) ?? '';

  // The base is stripped only where it is a real prefix -- `<base>/...` -- and
  // never on an exact match. A router with a basename hands over paths
  // without it, so usually there is nothing to strip; a page whose own slug
  // happens to equal the base segment would otherwise be mistaken for the
  // site root and canonicalised onto it.
  let path = pathname || '/';
  if (base && path.startsWith(`${base}/`)) path = path.slice(base.length);
  return `${origin}${servedPath(path, site)}`;
}

export interface CanonicalLink {
  tagName: 'link';
  rel: 'canonical';
  href: string;
  // React Router's meta descriptor type is an open record; the index signature lets
  // this spread into a route's `meta` return without a cast, as the hreflang
  // alternates do.
  [key: string]: unknown;
}

/**
 * `<link rel="canonical">` for the page, in the shape a route's `meta`
 * renders. Empty without a URL, so a site that sets no `site_url` emits
 * nothing -- what Sphinx does without `html_baseurl`.
 */
export function canonicalLink(url?: string): CanonicalLink[] {
  return url ? [{ tagName: 'link', rel: 'canonical', href: url }] : [];
}

export interface PrevNextLink {
  tagName: 'link';
  rel: 'prev' | 'next';
  href: string;
  title: string;
  // An open record, as `CanonicalLink`, so it spreads into a route's `meta`.
  [key: string]: unknown;
}

export interface PrevNextInput extends SitePathOptions {
  /** The page loader's `footer`: the page's neighbours, from `getFooterLinks`. */
  footer?: FooterLinks;
  /**
   * The project's headings, from `getProjectHeadings` called with the project
   * the loader passed to `getFooterLinks`, so that a heading's `path` is
   * exactly a footer link's `url`. `getFooterLinks` drops each neighbour's
   * enumerator; this is where it comes back from.
   */
  headings?: Pick<Heading, 'path' | 'enumerator'>[];
}

/**
 * `<link rel="prev">` and `<link rel="next">` for the page's neighbours in the
 * project's order, as the Sphinx lecture builds write them in the head: each
 * titled with the neighbour's title, numbered when the toc numbers it ("3.
 * Cross-References and Citations", the label the contents sidebar shows), and
 * left out on the first and last page.
 *
 * The home page is titled with the project's title, not the index page's own:
 * upstream's `getProjectHeadings`, which `getFooterLinks` reads, builds the
 * index entry from `project.title`. So the first lecture's `prev` reads
 * "QuantEcon Theme — Visual Fixture" in the fixture, where intro.md's heading
 * is "Introduction"; the Sphinx builds use the page's own title there.
 *
 * The href is root-relative: under the base URL and in the trailing-slash form
 * the static build serves, so it loads without a redirect. It stays
 * root-relative when `site_url` is set. The links name pages on the site the
 * reader is on, so a PR preview or a mirror keeps pointing at its own pages,
 * where an absolute href would send it to the `site_url` host; the Sphinx
 * builds write relative hrefs too.
 */
export function prevNextLinks({ footer, headings, ...site }: PrevNextInput): PrevNextLink[] {
  const links: PrevNextLink[] = [];
  for (const rel of ['prev', 'next'] as const) {
    const link = footer?.navigation?.[rel];
    if (!link?.url) continue;
    const enumerator = headings?.find((h) => h.path === link.url)?.enumerator;
    links.push({
      tagName: 'link',
      rel,
      href: servedPath(link.url, site),
      title: enumerator ? `${enumerator}. ${link.title}` : link.title,
    });
  }
  return links;
}

/**
 * An image URL a social scraper can fetch: root-relative paths take the origin.
 * A protocol-relative URL already names its own host, so it is left alone --
 * it begins with a slash but is not a path on this site.
 */
export function absoluteImage(image?: string, origin?: string): string | undefined {
  if (!image) return undefined;
  if (!origin || !image.startsWith('/') || image.startsWith('//')) return image;
  return `${origin}${image}`;
}

/**
 * The canonical origin: `site_url` (an absolute URL, trailing slash and path
 * dropped to the origin), else `https://<first domain>` -- the CLI validates
 * domains as bare hosts.
 */
export function siteOrigin(siteUrl?: string, domains?: string[]): string | undefined {
  const fromOption = siteUrl?.trim();
  if (fromOption) {
    try {
      return new URL(/^https?:\/\//i.test(fromOption) ? fromOption : `https://${fromOption}`).origin;
    } catch {
      // fall through to domains
    }
  }
  const host = domains?.find((d) => typeof d === 'string' && d.trim());
  if (!host) return undefined;
  const h = host.trim().replace(/\/+$/, '');
  return /^https?:\/\//i.test(h) ? h : `https://${h}`;
}

export interface SiteRootInput {
  /** The request's own origin (`getDomainFromRequest`), for a site that names none. */
  requestOrigin: string;
  /** The `site_url` option. */
  siteUrl?: string;
  /** `site.domains`, as `siteOrigin` takes it. */
  domains?: string[];
  /** The site's base URL (`BASE_URL`), with or without a trailing slash. */
  baseurl?: string;
}

/**
 * The site's root URL as the prefix sitemap.xml and robots.txt put before every
 * path they name (each page, the sitemap's stylesheet, the `Sitemap:` line):
 * the origin the canonical link takes, then the base URL, with no trailing
 * slash.
 *
 * The origin is `siteOrigin`'s, else the request's own, which is all a site
 * without `site_url` has. On a static build that request comes from the
 * renderer, not a reader, so without `site_url` the two files name no real
 * host. The base comes from the base URL, not from `site_url`, whose path
 * `siteOrigin` drops: the same two sources as the canonical link, so every
 * sitemap entry is its page's canonical href.
 */
export function siteRootUrl({ requestOrigin, siteUrl, domains, baseurl }: SiteRootInput): string {
  return `${siteOrigin(siteUrl, domains) ?? requestOrigin}${normalizeBaseurl(baseurl) ?? ''}`;
}

/**
 * sitemap.xml's entries: the paths `getSiteSlugs` lists, in the trailing-slash
 * form the canonical link names each page by, since a host redirects the
 * slashless form. `getSiteSlugs` names a project's home by its root (`''`, or
 * `/<project>`), so the site root becomes `/`. No base URL here: `siteRootUrl`
 * carries it, because `createSitemap` puts that one prefix before the
 * stylesheet's href as well as each entry.
 */
export function sitemapPaths(paths: string[]): string[] {
  return paths.map((path) => servedPath(path, {}));
}

const trim = (value: string): string => value.replace(/^\/+|\/+$/g, '');

function handle(twitter?: string): string | undefined {
  const t = twitter?.trim().replace(/^@/, '');
  return t ? `@${t}` : undefined;
}

/** BCP 47 code to an OpenGraph locale (`en` -> `en_US`, `zh-cn` -> `zh_CN`). */
export function ogLocale(code?: string): string | undefined {
  const c = code?.trim();
  if (!c) return undefined;
  const [lang, region] = c.split(/[-_]/);
  if (!lang) return undefined;
  if (region) return `${lang.toLowerCase()}_${region.toUpperCase()}`;
  const defaults: Record<string, string> = { en: 'en_US', fa: 'fa_IR', fr: 'fr_FR', zh: 'zh_CN', es: 'es_ES', ja: 'ja_JP' };
  return defaults[lang.toLowerCase()] ?? lang.toLowerCase();
}

/**
 * The tags to add to (or replace in) upstream's article set. Applied by
 * `mergeMeta`, which drops an upstream tag with the same name/property first,
 * so a site-level image does not sit beside a missing page image and
 * twitter:image follows the site's Twitter logo when one is configured.
 */
export function socialMetaTags({ domains, siteTitle, pageImage, url, options }: SeoInput): MetaDescriptor[] {
  const origin = siteOrigin(options?.site_url, domains);
  const image = absoluteImage(pageImage || options?.og_logo_url, origin);
  const twitterImage = absoluteImage(options?.twitter_logo_url, origin) || image;
  const tags: MetaDescriptor[] = [{ property: 'og:type', content: 'website' }];
  if (siteTitle) tags.push({ property: 'og:site_name', content: siteTitle });
  if (url) tags.push({ property: 'og:url', content: url });
  if (image) tags.push({ property: 'og:image', content: image });
  const site = handle(options?.twitter);
  if (site) {
    tags.push({ name: 'twitter:site', content: site });
    tags.push({ name: 'twitter:card', content: 'summary' });
  }
  if (twitterImage && (site || twitterImage !== absoluteImage(pageImage, origin))) {
    tags.push({ name: 'twitter:image', content: twitterImage });
  }
  const locale = ogLocale(options?.current_language);
  if (locale) tags.push({ property: 'og:locale', content: locale });
  return tags;
}

function key(tag: MetaDescriptor): string | undefined {
  const t = tag as Record<string, unknown>;
  if (typeof t.property === 'string') return `property:${t.property}`;
  if (typeof t.name === 'string') return `name:${t.name}`;
  return undefined;
}

/** `additions` win over `base` on the same name/property; order otherwise kept. */
export function mergeMeta(base: MetaDescriptor[], additions: MetaDescriptor[]): MetaDescriptor[] {
  const replaced = new Set(additions.map(key).filter((k): k is string => !!k));
  return [...base.filter((t) => !replaced.has(key(t) ?? '')), ...additions];
}
