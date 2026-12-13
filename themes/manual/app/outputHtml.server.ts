/**
 * The sanitiser for a cell output's HTML (app/outputs.ts prepareOutputs),
 * run by the page loader, on the server.
 *
 * It is sanitize-html, the library JupyterLab sanitises an untrusted
 * notebook's HTML with, parsing with htmlparser2, and its rules are
 * JupyterLab's, made stricter where a manual's page needs it. What it keeps
 * is an allowlist:
 *
 *   - elements: JupyterLab's (Google Caja's list), less its form controls,
 *     which do nothing without scripts and can send a form to another site;
 *     every other element is removed, and the text of most is kept, but
 *     nothing of a script, a style sheet, a text area, an option or a title.
 *     So no `script`, `style`, `link`, `meta`, `base`, `iframe`, `frame`,
 *     `object`, `embed` or `svg` reaches the page;
 *   - attributes: a short list for each element, and on any element `class`,
 *     `dir`, `hidden`, `lang`, `title`, `role`, `aria-*`, `data-*` and a
 *     sanitised `style`. So no `on*` handler, `srcdoc`, `id` or `name` (but
 *     a map's), `formaction` or `ping`;
 *   - URLs, in `href`, `src`, `srcset`, `cite` and `poster`: http, https and
 *     mailto, and relative ones; `data:` only for an image's own `data:image/`;
 *     never `javascript:`;
 *   - styles: a declaration whose value calls any function but a colour,
 *     gradient, transform or `calc()`-style one (so no `url()`, `var()` or
 *     `image-set()`), has an escape, a comment or an `@`, or makes an
 *     element `position: fixed` or `sticky`, is removed.
 *
 * An image, audio or video named by an http or https URL is kept, and
 * loads from that site, as an image named in a page's text does.
 *
 * The result is serialised afresh from what the parser read, every element
 * closed and every attribute quoted and escaped, a kept `style` rewritten
 * as `property:value`, so nothing in the output can reach the page around
 * it.
 */
import sanitizeHtml from 'sanitize-html';

/** JupyterLab's allowed elements (`@jupyterlab/apputils` sanitizer.ts), less its form controls. */
const TAGS = [
  'a',
  'abbr',
  'acronym',
  'address',
  'area',
  'article',
  'aside',
  'audio',
  'b',
  'bdi',
  'bdo',
  'big',
  'blockquote',
  'br',
  'canvas',
  'caption',
  'center',
  'cite',
  'code',
  'col',
  'colgroup',
  'data',
  'dd',
  'del',
  'details',
  'dfn',
  'dir',
  'div',
  'dl',
  'dt',
  'em',
  'figcaption',
  'figure',
  'font',
  'footer',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'header',
  'hgroup',
  'hr',
  'i',
  'img',
  'ins',
  'kbd',
  'legend',
  'li',
  'map',
  'mark',
  'menu',
  'meter',
  'nav',
  'nobr',
  'ol',
  'p',
  'picture',
  'pre',
  'progress',
  'q',
  's',
  'samp',
  'section',
  'small',
  'source',
  'span',
  'strike',
  'strong',
  'sub',
  'summary',
  'sup',
  'table',
  'tbody',
  'td',
  'tfoot',
  'th',
  'thead',
  'time',
  'tr',
  'track',
  'tt',
  'u',
  'ul',
  'var',
  'video',
  'wbr',
];

const CELL = ['colspan', 'rowspan', 'nowrap', 'scope', 'headers', 'abbr', 'axis'];

/** The attributes each element keeps; `*` is every element's. */
const ATTRIBUTES: Record<string, string[]> = {
  '*': [
    'class',
    'dir',
    'hidden',
    'lang',
    'title',
    'style',
    'role',
    'aria-*',
    'data-*',
    'align',
    'valign',
    'width',
    'height',
  ],
  a: ['href', 'hreflang', 'rel', 'target', 'type'],
  area: ['alt', 'coords', 'href', 'shape', 'rel', 'target'],
  audio: ['src', 'controls', 'loop', 'muted', 'preload'],
  blockquote: ['cite'],
  col: ['span'],
  colgroup: ['span'],
  data: ['value'],
  del: ['cite', 'datetime'],
  details: ['open'],
  font: ['color', 'face', 'size'],
  hr: ['noshade', 'size'],
  img: ['src', 'srcset', 'sizes', 'alt', 'border', 'hspace', 'vspace', 'usemap', 'loading', 'decoding'],
  ins: ['cite', 'datetime'],
  li: ['value', 'type'],
  map: ['name'],
  meter: ['value', 'min', 'max', 'low', 'high', 'optimum'],
  ol: ['start', 'type', 'reversed'],
  progress: ['value', 'max'],
  q: ['cite'],
  source: ['src', 'srcset', 'sizes', 'type', 'media'],
  table: ['border', 'cellpadding', 'cellspacing', 'summary', 'frame', 'rules'],
  td: CELL,
  th: CELL,
  time: ['datetime'],
  track: ['src', 'kind', 'srclang', 'label', 'default'],
  ul: ['type'],
  video: ['src', 'controls', 'loop', 'muted', 'preload', 'poster', 'playsinline'],
};

/**
 * The CSS functions a style may call: colours, gradients, transforms and
 * arithmetic, none of which loads anything. Not `var()`, which could take a
 * value with a URL from the page.
 */
const SAFE_FUNCTIONS = [
  'rgba?',
  'hsla?',
  'hwb',
  'lab',
  'lch',
  'oklab',
  'oklch',
  'color',
  'color-mix',
  'calc',
  'min',
  'max',
  'clamp',
  '(?:repeating-)?(?:linear|radial|conic)-gradient',
  'translate(?:x|y|z|3d)?',
  'rotate(?:x|y|z|3d)?',
  'scale(?:x|y|z|3d)?',
  'skew(?:x|y)?',
  'matrix(?:3d)?',
  'perspective',
];
const SAFE_FUNCTION = new RegExp(`^(?:${SAFE_FUNCTIONS.join('|')})$`, 'i');

/** One CSS declaration, `property: value`, if it is safe to keep. */
function safeDeclaration(declaration: string): boolean {
  const colon = declaration.indexOf(':');
  if (colon < 1) return false;
  const property = declaration.slice(0, colon).trim().toLowerCase();
  const value = declaration.slice(colon + 1);
  if (!/^-?[a-z][a-z-]*$/.test(property)) return false;
  // An escape or a comment can hide a function's name; an @ starts a rule.
  if (/[\\@]|\/\*/.test(value)) return false;
  // Every parenthesis opens a function this list allows.
  const calls = [...value.matchAll(/([\w-]*)\s*\(/g)];
  if (calls.length !== (value.match(/\(/g) ?? []).length) return false;
  if (calls.some(([, name]) => !SAFE_FUNCTION.test(name))) return false;
  if (property === 'position' && /\b(?:fixed|sticky)\b/i.test(value)) return false;
  return true;
}

/** A `style` attribute with only its safe declarations, or undefined when none is left. */
export function sanitizeStyle(style: string): string | undefined {
  const kept = style
    .split(';')
    .map((declaration) => declaration.trim())
    .filter((declaration) => declaration && safeDeclaration(declaration));
  return kept.length ? kept.join('; ') : undefined;
}

type Attributes = Record<string, string>;

/** Every element's `style`, sanitised. */
function withStyle(tagName: string, attribs: Attributes) {
  if (attribs.style === undefined) return { tagName, attribs };
  const { style, ...rest } = attribs;
  const clean = sanitizeStyle(style);
  return { tagName, attribs: clean ? { ...rest, style: clean } : rest };
}

/**
 * A link opens in this tab, or, with `target="_blank"`, in a new one that
 * has no hold on this page; any other target is dropped.
 */
function link(tagName: string, attribs: Attributes) {
  const { target, ...rest } = attribs;
  return withStyle(tagName, target === '_blank' ? { ...rest, target, rel: 'noopener noreferrer' } : rest);
}

/** An image's `data:` URL is kept only when it is an image's own (`data:image/…`). */
function image(tagName: string, attribs: Attributes) {
  const next = { ...attribs };
  if (/^\s*data:/i.test(next.src ?? '') && !/^\s*data:image\//i.test(next.src)) delete next.src;
  if (/data:(?!image\/)/i.test(next.srcset ?? '')) delete next.srcset;
  return withStyle(tagName, next);
}

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: TAGS,
  allowedAttributes: ATTRIBUTES,
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: { img: ['http', 'https', 'data'] },
  allowedSchemesAppliedToAttributes: ['href', 'src', 'cite', 'poster'],
  allowProtocolRelative: true,
  disallowedTagsMode: 'discard',
  nonTextTags: ['script', 'style', 'textarea', 'option', 'title'],
  // Void elements, written without an end tag.
  selfClosing: ['area', 'br', 'col', 'hr', 'img', 'source', 'track', 'wbr'],
  transformTags: { '*': withStyle, a: link, area: link, img: image },
};

/** A cell output's HTML, sanitised and serialised afresh. */
export function sanitizeOutputHtml(html: string): string {
  return sanitizeHtml(html, OPTIONS);
}
