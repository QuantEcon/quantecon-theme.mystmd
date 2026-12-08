/**
 * SVG markup for a diagram placed inline in the page (app/diagrams.ts): a
 * small parser for SVG files, the sanitiser that decides what of a file
 * reaches the page, and the id prefixer.
 *
 * The parser reads the XML that drawing tools and hand-written diagrams use:
 * elements, quoted attributes, text, CDATA, comments, processing
 * instructions and a doctype, with the five predefined entities and
 * character references. Anything else (an entity the file declares in its
 * doctype, a tag left open, a second root element) fails, and the diagram is
 * shown as an image instead.
 *
 * Plain TypeScript with no imports, so tests/unit runs it under `node --test`.
 */

export type SvgElement = { name: string; attrs: [string, string][]; children: SvgChild[] };
export type SvgChild = SvgElement | string;

/** Markup that is not an SVG file this parser reads. */
export class SvgParseError extends Error {}

/** How deeply elements may nest: far beyond any drawing, and well inside the call stack. */
const MAX_DEPTH = 256;

const NAME = /[A-Za-z_:À-￿][-\w:.·À-￿]*/y;
const SPACE = /[ \t\r\n]*/y;
const PREDEFINED: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };

/** Text with its entity and character references replaced, and any NUL made U+FFFD. */
function decode(text: string): string {
  return text.replace(/\0/g, '�').replace(/&([^;]*)(;?)/g, (_, ref: string, semi: string) => {
    if (!semi) throw new SvgParseError('an & that starts no reference');
    const hex = /^#x([0-9a-f]+)$/i.exec(ref);
    const dec = /^#([0-9]+)$/.exec(ref);
    if (hex || dec) {
      const code = hex ? parseInt(hex[1], 16) : parseInt(dec![1], 10);
      if (!(code > 0 && code <= 0x10ffff) || (code >= 0xd800 && code <= 0xdfff)) {
        throw new SvgParseError(`the character reference &${ref}; names no character`);
      }
      return String.fromCodePoint(code);
    }
    if (ref in PREDEFINED) return PREDEFINED[ref];
    throw new SvgParseError(`the entity &${ref}; is not one of XML's own`);
  });
}

/** The root element of an SVG file. Throws SvgParseError when the markup is not one. */
export function parseSvg(input: string): SvgElement {
  const src = input.replace(/^﻿/, '');
  let pos = 0;
  const fail = (what: string): never => {
    throw new SvgParseError(`${what} (at character ${pos})`);
  };
  const at = (s: string) => src.startsWith(s, pos);
  const skipSpace = () => {
    SPACE.lastIndex = pos;
    SPACE.exec(src);
    pos = SPACE.lastIndex;
  };
  const skipPast = (end: string, what: string) => {
    const i = src.indexOf(end, pos);
    if (i < 0) fail(`an unclosed ${what}`);
    pos = i + end.length;
  };
  const name = () => {
    NAME.lastIndex = pos;
    const m = NAME.exec(src);
    if (!m) fail('a name was expected');
    pos = NAME.lastIndex;
    return m![0];
  };
  // A doctype, with its internal subset if it has one. What the subset
  // declares is not read: a reference to an entity it declares fails later.
  const doctype = () => {
    pos += '<!DOCTYPE'.length;
    let depth = 0;
    let quote = '';
    while (pos < src.length) {
      const c = src[pos];
      if (quote) {
        if (c === quote) quote = '';
      } else if (at('<!--')) {
        skipPast('-->', 'comment');
        continue;
      } else if (c === '"' || c === "'") {
        quote = c;
      } else if (c === '[') {
        depth++;
      } else if (c === ']') {
        depth--;
      } else if (c === '>' && depth === 0) {
        pos++;
        return;
      }
      pos++;
    }
    fail('an unclosed doctype');
  };
  // Space, comments and processing instructions (the XML declaration is
  // one) around the root element, and the doctype before it.
  const misc = (before: boolean) => {
    for (;;) {
      skipSpace();
      if (at('<!--')) skipPast('-->', 'comment');
      else if (at('<?')) skipPast('?>', 'processing instruction');
      else if (before && at('<!DOCTYPE')) {
        doctype();
        before = false;
      } else return;
    }
  };

  misc(true);
  const stack: SvgElement[] = [];
  let root: SvgElement | undefined;
  const addText = (text: string) => {
    if (!text) return;
    const parent = stack[stack.length - 1];
    if (!parent) {
      if (text.trim()) fail('text outside the root element');
      return;
    }
    const last = parent.children.length - 1;
    if (typeof parent.children[last] === 'string') parent.children[last] += text;
    else parent.children.push(text);
  };
  while (!root || stack.length) {
    if (pos >= src.length) fail(root ? `<${stack[stack.length - 1].name}> is not closed` : 'no root element');
    if (at('</')) {
      pos += 2;
      const closing = name();
      skipSpace();
      if (!at('>')) fail('> was expected');
      pos++;
      const open = stack.pop();
      if (!open) fail(`</${closing}> closes no element`);
      if (open!.name !== closing) fail(`</${closing}> closes <${open!.name}>`);
    } else if (at('<!--')) {
      skipPast('-->', 'comment');
    } else if (at('<![CDATA[')) {
      pos += '<![CDATA['.length;
      const end = src.indexOf(']]>', pos);
      if (end < 0) fail('an unclosed CDATA section');
      addText(src.slice(pos, end).replace(/\0/g, '�'));
      pos = end + 3;
    } else if (at('<?')) {
      skipPast('?>', 'processing instruction');
    } else if (at('<!')) {
      fail('a declaration inside the root element');
    } else if (at('<')) {
      pos++;
      const el: SvgElement = { name: name(), attrs: [], children: [] };
      let empty = false;
      for (;;) {
        const before = pos;
        skipSpace();
        if (at('/>')) {
          pos += 2;
          empty = true;
          break;
        }
        if (at('>')) {
          pos++;
          break;
        }
        if (pos === before) fail('a space was expected before an attribute');
        const attr = name();
        skipSpace();
        if (!at('=')) fail(`= was expected after ${attr}`);
        pos++;
        skipSpace();
        const quote = src[pos];
        if (quote !== '"' && quote !== "'") fail(`the value of ${attr} is not quoted`);
        const end = src.indexOf(quote, pos + 1);
        if (end < 0) fail(`the value of ${attr} is not closed`);
        const raw = src.slice(pos + 1, end);
        if (raw.includes('<')) fail(`the value of ${attr} holds a <`);
        pos = end + 1;
        if (el.attrs.some(([k]) => k === attr)) fail(`<${el.name}> has two ${attr} attributes`);
        // XML's attribute-value normalisation: each line break or tab is a space.
        el.attrs.push([attr, decode(raw.replace(/\r\n|[\t\n\r]/g, ' '))]);
      }
      const parent = stack[stack.length - 1];
      if (parent) parent.children.push(el);
      else if (root) fail('a second root element');
      else root = el;
      if (!empty) {
        if (stack.length >= MAX_DEPTH) fail(`elements nested more than ${MAX_DEPTH} deep`);
        stack.push(el);
      }
    } else {
      const next = src.indexOf('<', pos);
      addText(decode(src.slice(pos, next < 0 ? src.length : next)));
      pos = next < 0 ? src.length : next;
    }
  }
  misc(false);
  if (pos < src.length) fail('content after the root element');
  return root;
}

/**
 * The SVG elements a diagram may use. Anything else is dropped with its
 * content: `script`; `foreignObject`, whose content would be HTML; the
 * animation elements, which can set an attribute such as `href` after this
 * check; `metadata`; another vocabulary's elements (`sodipodi:namedview`);
 * and HTML's elements, which an HTML parser would take out of the SVG.
 * `style` makes the whole file an image (sanitizeSvg).
 */
const ELEMENTS = new Set([
  'a', 'circle', 'clipPath', 'defs', 'desc', 'ellipse', 'feBlend', 'feColorMatrix',
  'feComponentTransfer', 'feComposite', 'feConvolveMatrix', 'feDiffuseLighting',
  'feDisplacementMap', 'feDistantLight', 'feDropShadow', 'feFlood', 'feFuncA', 'feFuncB',
  'feFuncG', 'feFuncR', 'feGaussianBlur', 'feImage', 'feMerge', 'feMergeNode', 'feMorphology',
  'feOffset', 'fePointLight', 'feSpecularLighting', 'feSpotLight', 'feTile', 'feTurbulence',
  'filter', 'g', 'image', 'line', 'linearGradient', 'marker', 'mask', 'path', 'pattern',
  'polygon', 'polyline', 'radialGradient', 'rect', 'stop', 'svg', 'switch', 'symbol', 'text',
  'textPath', 'title', 'tspan', 'use', 'view',
]);

/**
 * Elements whose content is text alone. In an HTML page their content is
 * parsed as HTML, so any element inside them is dropped.
 */
const TEXT_ONLY = new Set(['title', 'desc']);

/** The namespaced attributes kept; others (`inkscape:label`, `xmlns:*`) are dropped. */
const NAMESPACED = new Set(['xlink:href', 'xml:space', 'xml:lang']);

/** Attributes whose value is CSS that may name a URL with `url()`. */
const CSS_URLS = new Set([
  'style', 'fill', 'stroke', 'filter', 'clip-path', 'mask', 'marker-start', 'marker-mid', 'marker-end', 'cursor',
]);

/** Attributes whose value is a list of ids. */
const ID_LISTS = new Set([
  'aria-activedescendant', 'aria-controls', 'aria-describedby', 'aria-details',
  'aria-errormessage', 'aria-flowto', 'aria-labelledby', 'aria-owns',
]);

const URL_FN = /url\(\s*(['"]?)([^'")]*)\1\s*\)/gi;

/**
 * Where a diagram's markup takes the prefix for its ids (prefixSvg). The
 * sanitised markup is kept as the text between these places, so each copy
 * of a diagram in a page can be given ids of its own when it is rendered.
 */
const PREFIX = Symbol('prefix');
type Piece = string | typeof PREFIX;

export type SanitizedSvg = { ok: true; parts: string[] } | { ok: false; reason: string };

function elementsOf(el: SvgElement): SvgElement[] {
  const out = [el];
  for (const child of el.children) if (typeof child !== 'string') out.push(...elementsOf(child));
  return out;
}

/**
 * Whether CSS in an attribute could load something from outside the page.
 * The image functions and `src()` take a URL as a bare string, so they are
 * refused in `style` and in every presentation attribute alike: `cursor`
 * takes an image, and so does `mask`, which is the `mask` shorthand.
 */
function loadsOutside(value: string): boolean {
  // An escape can spell `url(` so that no plain-text check sees it.
  if (value.includes('\\')) return true;
  const urls = [...value.matchAll(URL_FN)];
  if (urls.length !== (value.match(/url\(/gi) ?? []).length) return true;
  if (urls.some(([, , target]) => !target.trim().startsWith('#'))) return true;
  return /(?:image-set|image|cross-fade|element|src)\s*\(|@import/i.test(value);
}

/**
 * Whether a fragment (the text after `#`) names one of the diagram's ids.
 * A browser looks a fragment up as it is written and then percent-decoded,
 * so `#%6eode` names `node`.
 */
function namesId(fragment: string, ids: Set<string>): boolean {
  if (ids.has(fragment)) return true;
  try {
    return ids.has(decodeURIComponent(fragment));
  } catch {
    return false;
  }
}

/**
 * The attribute as it reaches the page, its references to the diagram's
 * own ids marked for the prefix, or null when it is dropped.
 */
function cleanAttr(name: string, value: string, ids: Set<string>): Piece[] | null {
  // An HTML parser lower-cases the attribute names of inline SVG, so
  // `HREF` would reach the page as `href`: every name is compared in
  // lower case.
  const lower = name.toLowerCase();
  if (lower.startsWith('on')) return null;
  if (lower === 'xmlns' || lower.startsWith('xmlns:')) return null;
  if (lower.includes(':') && !NAMESPACED.has(lower)) return null;
  // A diagram must not take the page's focus when it loads.
  if (lower === 'autofocus') return null;
  // A link's `ping` sends a request to its URLs when the link is followed.
  if (lower === 'ping') return null;
  if (lower === 'id') return [PREFIX, value];
  // A reference keeps its fragment as written: the prefix is plain text,
  // so it decodes to the prefixed id as the fragment decodes to the id.
  if (lower === 'href' || lower === 'xlink:href') {
    const target = value.trim();
    if (!target.startsWith('#')) return null;
    return namesId(target.slice(1), ids) ? ['#', PREFIX, target.slice(1)] : [target];
  }
  if (CSS_URLS.has(lower)) {
    if (loadsOutside(value)) return null;
    const out: Piece[] = [];
    let last = 0;
    for (const m of value.matchAll(URL_FN)) {
      const [whole, quote, target] = m;
      const fragment = target.trim().slice(1);
      if (!namesId(fragment, ids)) continue;
      out.push(value.slice(last, m.index), `url(${quote}#`, PREFIX, `${fragment}${quote})`);
      last = m.index! + whole.length;
    }
    out.push(value.slice(last));
    return out;
  }
  if (ID_LISTS.has(lower)) {
    return value.split(/(\s+)/).flatMap((token): Piece[] => (ids.has(token) ? [PREFIX, token] : [token]));
  }
  return [value];
}

/**
 * The element with the elements ELEMENTS leaves out dropped, with their
 * content. `found.style` records a `<style>` element that would have
 * reached the page.
 */
function cleanElement(el: SvgElement, found: { style: boolean }): SvgElement | null {
  if (el.name === 'style') found.style = true;
  if (!ELEMENTS.has(el.name)) return null;
  const children = TEXT_ONLY.has(el.name)
    ? el.children.filter((c) => typeof c === 'string')
    : el.children
        .map((c) => (typeof c === 'string' ? c : cleanElement(c, found)))
        .filter((c): c is SvgChild => c !== null);
  return { name: el.name, attrs: el.attrs, children };
}

const escapeText = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escapeAttr = (s: string) => escapeText(s).replace(/"/g, '&quot;');

function serialize(el: SvgElement, ids: Set<string>, out: Piece[]) {
  out.push(`<${el.name}`);
  for (const [name, value] of el.attrs) {
    const pieces = cleanAttr(name, value, ids);
    if (!pieces) continue;
    out.push(` ${name}="`, ...pieces.map((p) => (p === PREFIX ? p : escapeAttr(p))), '"');
  }
  if (!el.children.length) {
    out.push('/>');
    return;
  }
  out.push('>');
  for (const child of el.children) {
    if (typeof child === 'string') out.push(escapeText(child));
    else serialize(child, ids, out);
  }
  out.push(`</${el.name}>`);
}

/** An element's attribute, its name compared in lower case, as an HTML parser reads it. */
const attrOf = (el: SvgElement, name: string) => el.attrs.find(([k]) => k.toLowerCase() === name)?.[1];

/** The text inside an element. */
const textOf = (el: SvgElement): string =>
  el.children.map((c) => (typeof c === 'string' ? c : textOf(c))).join('');

/**
 * The attributes of the root `<svg>`, the one element of a diagram that
 * takes part in the page's layout:
 *
 * - Its `style` and `class` are dropped, so it cannot place itself over the
 *   page (`position: fixed`) or take the page's own classes. Inside the
 *   SVG, CSS positioning does not apply, so an element's `style` and
 *   `class` reach only the drawing.
 * - It keeps its own accessible name: a nonblank `aria-label`, an
 *   `aria-labelledby` that names an element with text, or a `<title>` of
 *   its own with text. An `aria-label` or `aria-labelledby` that names
 *   nothing is dropped. With no name, it takes the figure's alt text as its
 *   `aria-label`.
 * - It keeps its own role. With none, it takes `role="img"`, unless it
 *   holds a link or an element with a `tabindex`: the content of an image
 *   is presentational, so those would be stops in the tab order inside an
 *   image. It then keeps the implicit role of `<svg>`, whose content is not.
 * - With no `viewBox` but a width and a height in user units, it gets the
 *   `viewBox` they imply, so it scales to the width of its frame.
 */
function rootAttrs(root: SvgElement, alt: string | undefined): [string, string][] {
  const has = (name: string) => attrOf(root, name) !== undefined;
  const byId = new Map(
    elementsOf(root).flatMap((el): [string, SvgElement][] => {
      const id = attrOf(el, 'id');
      return id === undefined ? [] : [[id, el]];
    }),
  );
  const named = (el: SvgElement) => !!(attrOf(el, 'aria-label')?.trim() || textOf(el).trim());
  const labelled = !!attrOf(root, 'aria-label')?.trim();
  const labelledBy = (attrOf(root, 'aria-labelledby') ?? '')
    .split(/\s+/)
    .some((id) => byId.has(id) && named(byId.get(id)!));
  const title = root.children.find((c): c is SvgElement => typeof c !== 'string' && c.name === 'title');
  const titled = !!title && !!textOf(title).trim();
  // A link the sanitiser keeps: one to a fragment.
  const isLink = (el: SvgElement) =>
    el.name === 'a' && ['href', 'xlink:href'].some((k) => attrOf(el, k)?.trim().startsWith('#'));
  const focusable = elementsOf(root)
    .slice(1)
    .some((el) => isLink(el) || attrOf(el, 'tabindex') !== undefined);

  const out = root.attrs.filter(([k]) => {
    const name = k.toLowerCase();
    if (name === 'style' || name === 'class') return false;
    if (name === 'aria-label') return labelled;
    if (name === 'aria-labelledby') return labelledBy;
    return true;
  });
  if (!has('role') && !focusable) out.push(['role', 'img']);
  if (!labelled && !labelledBy && !titled && alt?.trim()) out.push(['aria-label', alt.trim()]);
  const size = (v: string | undefined) => (v && /^\s*\d+(\.\d+)?(px)?\s*$/.test(v) ? parseFloat(v) : NaN);
  const [w, h] = [size(attrOf(root, 'width')), size(attrOf(root, 'height'))];
  if (!has('viewbox') && w > 0 && h > 0) out.push(['viewBox', `0 0 ${w} ${h}`]);
  return out;
}

/**
 * An SVG file's markup as it may be placed in the page, or why it may not.
 *
 * Dropped: the XML declaration and any doctype; comments; `<script>`,
 * `<foreignObject>` and the other elements ELEMENTS leaves out, with their
 * content; every `on*` attribute; an `href` or `xlink:href` that is not a
 * reference to a fragment (`#id`), so no link, `javascript:` URL or file
 * outside the page; a link's `ping`; namespaced attributes other than
 * NAMESPACED; CSS, in `style` or a presentation attribute, that could load
 * anything (`url()` other than `url(#id)`, an escape, `image-set()` and the
 * other image functions, `@import`); and the root's `style` and `class`
 * (rootAttrs). Kept: the rest, including `role`, the `aria-*` attributes,
 * `<title>` and `<desc>`.
 *
 * A file with a `<style>` element is not placed inline: its rules would
 * apply to the whole page, so it is shown as an image, as it was drawn.
 *
 * Every id the diagram declares, and every reference to one (`href="#id"`,
 * `url(#id)`, an `aria-*` id list), is marked to take a prefix, which
 * prefixSvg adds. A reference's fragment may be percent-encoded.
 */
export function sanitizeSvg(input: string, { alt }: { alt?: string } = {}): SanitizedSvg {
  let parsed: SvgElement;
  try {
    parsed = parseSvg(input);
  } catch (error) {
    if (error instanceof SvgParseError) return { ok: false, reason: `its markup does not parse: ${error.message}` };
    throw error;
  }
  if (parsed.name !== 'svg') return { ok: false, reason: `its root element is <${parsed.name}>, not <svg>` };
  const found = { style: false };
  const kept = cleanElement(parsed, found)!;
  if (found.style) {
    return { ok: false, reason: 'it has a <style> element, whose rules would apply to the whole page' };
  }
  // Read from what is kept, so a name in a dropped element is no name.
  kept.attrs = rootAttrs(kept, alt);
  const ids = new Set(
    elementsOf(kept).flatMap((el) => el.attrs.filter(([k]) => k.toLowerCase() === 'id').map(([, v]) => v)),
  );
  const pieces: Piece[] = [];
  serialize(kept, ids, pieces);
  const parts: string[] = [''];
  for (const piece of pieces) {
    if (piece === PREFIX) parts.push('');
    else parts[parts.length - 1] += piece;
  }
  return { ok: true, parts };
}

/**
 * A sanitised diagram's markup with `prefix` before each of its ids and
 * every reference to them, so that two diagrams in one page, or two copies
 * of one, never share an id. The prefix must be safe in an attribute value
 * and in `url(#…)`: letters, digits, `-` and `_`.
 */
export function prefixSvg(parts: readonly string[], prefix: string): string {
  if (!/^[\w-]*$/.test(prefix)) throw new Error(`the id prefix "${prefix}" is not letters, digits, - and _`);
  return parts.join(prefix);
}
