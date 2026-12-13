/**
 * The site's logo at the foot of the contents rail
 * (app/components/RailLogo.tsx), from its `logo`, `logo_dark`, `logo_alt`
 * and `logo_url` options: MyST's own names for a site's logo, which the
 * stock book theme reads too. `logo` and `logo_dark` are `file` options, so
 * the MyST CLI copies each file into the build and the theme's loader points
 * it at the site's copy (getConfig in packages/common).
 *
 * Plain TypeScript with no imports, so tests/unit runs it under `node --test`.
 */

/** The logo options, as the site manifest gives them. */
export interface LogoOptions {
  logo?: unknown;
  logo_dark?: unknown;
  logo_alt?: unknown;
  logo_url?: unknown;
}

export interface RailLogo {
  /** The image, shown in both schemes unless `dark` is set. */
  src: string;
  /** The image for the dark scheme, when the site sets one. */
  dark?: string;
  /**
   * The images' alt text: `logo_alt`, else empty, so the image is
   * decorative. The theme cannot know what an image shows, and the site's
   * name, which the header link already reads, need not be what it shows:
   * QuantEcon's manuals show QuantEcon's logo.
   */
  alt: string;
  /**
   * Where the logo links: `logo_url` as the URL parser reads it, when it is
   * an http or https URL. Not as written: a browser reads `https:quantecon.org`
   * on an https page as a path on the site, while the parser, and `host`, read
   * it as quantecon.org. The parsed URL goes where the link's name says.
   */
  href?: string;
  /**
   * The link's name when the image has no alt text: the host it leads to,
   * without a leading `www.`, so the link is never nameless.
   */
  host?: string;
}

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/** A link out of the site: an http or https URL, else nothing. */
function linkOf(value: unknown): URL | undefined {
  try {
    const url = new URL(text(value));
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : undefined;
  } catch {
    return undefined;
  }
}

/** The rail's logo, or null when the site sets no `logo`: then the rail is as it was. */
export function railLogo(options: LogoOptions | undefined): RailLogo | null {
  const src = text(options?.logo);
  if (!src) return null;
  const dark = text(options?.logo_dark);
  const url = linkOf(options?.logo_url);
  return {
    src,
    ...(dark ? { dark } : {}),
    alt: text(options?.logo_alt),
    ...(url ? { href: url.href, host: url.hostname.replace(/^www\./, '') } : {}),
  };
}
