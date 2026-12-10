import type { TextRun } from './copyMathFormat';
import { joinTextRuns, texForClipboard, whiteSpaceOf } from './copyMathFormat';

/**
 * A `copy` handler that puts each KaTeX expression on the clipboard once, as
 * its TeX, in place of the doubled, line-broken text a browser serialises
 * from KaTeX's two copies (the hidden MathML and the visible HTML). It
 * follows KaTeX's own `contrib/copy-tex`, which is opt-in and cannot be
 * configured, with two differences: the plain text keeps the selection's
 * paragraph breaks, and the HTML flavour carries the TeX too, rather than
 * both copies.
 *
 *   - A selection that starts or ends inside an expression's text takes the
 *     whole expression. One that only touches an expression, ending at its
 *     start or starting at its end, leaves it out.
 *   - `text/plain` is laid out from the page as the browser's copy would be:
 *     line breaks at block boundaries, tabs between table cells, nothing that
 *     is not rendered, and nothing under `user-select: none`, such as a
 *     display equation's number or a code block's line numbers.
 *   - `text/html` is the selected markup, with the same parts left out and
 *     each expression replaced by the same TeX, set left to right. It is
 *     wrapped, as a browser's copy is, in the elements around the selection
 *     up to the block it sits in, a table or list with its rows or items.
 *     Classes, which mean nothing to the paste target, are dropped, and
 *     relative links and image sources made absolute.
 *
 * A selection with no maths in it, or a copy from a form field or editable
 * region, is left to the browser's own copy.
 */

const KATEX = '.katex';
/** Set on the document by `installMathCopy`, so a second call adds nothing. */
const INSTALLED = Symbol.for('quantecon.copyMath');

/** Registers the handler on `doc`, once. Client only: call it from a browser entry. */
export function installMathCopy(doc: Document): void {
  const marked = doc as Document & { [INSTALLED]?: true };
  if (marked[INSTALLED]) return;
  marked[INSTALLED] = true;
  doc.addEventListener('copy', onCopy);
}

function closestKatex(node: Node): Element | null {
  const el = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement;
  return el?.closest(KATEX) ?? null;
}

function texOf(katex: Element): string {
  const annotation = katex.querySelector('annotation[encoding="application/x-tex"]');
  const tex = annotation?.textContent ?? katex.querySelector('.katex-html')?.textContent ?? '';
  return texForClipboard(tex, !!katex.closest('.katex-display'));
}

/** The expressions `range` reaches into, one it lies inside included. */
function mathsIn(range: Range): Element[] {
  const ancestor = range.commonAncestorContainer;
  const inside = closestKatex(ancestor);
  if (inside) return [inside];
  const root =
    ancestor.nodeType === Node.ELEMENT_NODE ? (ancestor as Element) : ancestor.parentElement;
  if (!root) return [];
  return Array.from(root.querySelectorAll(KATEX)).filter((el) => range.intersectsNode(el));
}

/**
 * Moves the range's ends out of any expression they fall in: to take the
 * whole of it where the range holds some of the expression's visible text,
 * and to leave it out where the range only touches it. The hidden MathML
 * comes first in an expression, so only its visible HTML is measured.
 */
function widenToMaths(range: Range): void {
  const doc = range.startContainer.ownerDocument!;
  const visible = (katex: Element) => katex.querySelector('.katex-html') ?? katex;
  const startMath = closestKatex(range.startContainer);
  if (startMath) {
    const html = visible(startMath);
    const rest = doc.createRange();
    rest.setStart(range.startContainer, range.startOffset);
    rest.setEnd(html, html.childNodes.length);
    if (rest.toString()) range.setStartBefore(startMath);
    else range.setStartAfter(startMath);
  }
  const endMath = closestKatex(range.endContainer);
  if (endMath) {
    const html = visible(endMath);
    const head = doc.createRange();
    head.setStart(html, 0);
    head.setEnd(range.endContainer, range.endOffset);
    if (head.toString()) range.setEndAfter(endMath);
    else range.setEndBefore(endMath);
  }
}

function onCopy(event: ClipboardEvent): void {
  if (event.defaultPrevented || !event.clipboardData) return;
  const target = event.target;
  if (
    target instanceof HTMLElement &&
    (target.closest('input, textarea') || target.isContentEditable)
  ) {
    return;
  }
  const doc = event.currentTarget as Document;
  const selection = doc.getSelection();
  if (!selection || selection.rangeCount !== 1 || selection.isCollapsed) return;

  // A copy of the selection's range, so widening it leaves what the reader
  // selected as it is.
  const range = selection.getRangeAt(0).cloneRange();
  // Any expression the selection reaches into, if only its hidden MathML:
  // the browser's own copy would paste that MathML as loose glyphs, one to a
  // line, so the copy is taken over even when the expression is left out. A
  // triple-click before an expression ends inside it like that, Chrome's
  // paragraph stopping at the hidden MathML.
  if (mathsIn(range).length === 0) return;
  widenToMaths(range);
  if (range.collapsed) return;

  const ancestor = range.commonAncestorContainer;
  const root =
    ancestor.nodeType === Node.ELEMENT_NODE ? (ancestor as Element) : ancestor.parentElement;
  if (!root) return;
  const texts = new Map(mathsIn(range).map((el) => [el, texOf(el)] as const));

  const { plain, html } = serialise(range, root, texts);
  event.clipboardData.setData('text/plain', plain);
  event.clipboardData.setData('text/html', html);
  event.preventDefault();
}

/** `srcset` candidates with their URLs made absolute. */
function absoluteSrcset(value: string, base: string): string {
  return value
    .split(',')
    .map((candidate) => {
      const [url, ...descriptors] = candidate.trim().split(/\s+/);
      return [new URL(url, base).href, ...descriptors].join(' ');
    })
    .join(', ');
}

/**
 * An element without its children, as it goes into the HTML flavour: no
 * class, and its links and sources absolute, so they still lead somewhere
 * from wherever the markup is pasted.
 */
function shallowCopy(el: Element): Element {
  const copy = el.cloneNode(false) as Element;
  copy.removeAttribute('class');
  for (const name of ['href', 'src', 'srcset']) {
    const value = el.getAttribute(name);
    if (value === null) continue;
    try {
      copy.setAttribute(
        name,
        name === 'srcset' ? absoluteSrcset(value, el.baseURI) : new URL(value, el.baseURI).href
      );
    } catch {
      copy.removeAttribute(name);
    }
  }
  return copy;
}

/**
 * The blocks a copy keeps around a selection inside one of them. A list
 * item, a term or a definition takes its list, and a cell or row its table:
 * pasted without them, they are dropped or misread.
 */
const BLOCK = /^(P|H[1-6]|PRE|BLOCKQUOTE|LI|DT|DD|UL|OL|DL)$/;
const LIST_ITEM = /^(LI|DT|DD)$/;
const TABLE_PART = /^(TABLE|THEAD|TBODY|TFOOT|TR|TD|TH)$/;

/**
 * The elements the HTML flavour is wrapped in, innermost first: from the
 * selection's common ancestor up through its inline ancestors (a link, a
 * `strong`, a code span) to the nearest block, as a browser's own copy keeps
 * them. A selection across blocks has a container such as a `div` or a
 * `section` for its ancestor, which is left out.
 */
function wrappersOf(root: Element): Element[] {
  const view = root.ownerDocument.defaultView!;
  const chain: Element[] = [];
  for (let el: Element | null = root; el; el = el.parentElement) {
    const tag = el.tagName;
    if (TABLE_PART.test(tag)) {
      chain.push(el);
      if (tag === 'TABLE') break;
      continue;
    }
    if (BLOCK.test(tag)) {
      chain.push(el);
      const list = el.parentElement;
      if (LIST_ITEM.test(tag) && list && /^(UL|OL|DL)$/.test(list.tagName)) chain.push(list);
      break;
    }
    const display = view.getComputedStyle(el).display;
    if (!display.startsWith('inline') && display !== 'contents') break;
    chain.push(el);
  }
  return chain;
}

/**
 * The selection as text and as markup, from one walk over the live page. An
 * expression becomes its TeX in both, and both leave out what the page does
 * not render or the reader cannot select. The markup is built here rather
 * than with `Range.cloneContents`, which would keep a display equation's
 * number.
 */
function serialise(
  range: Range,
  root: Element,
  texts: Map<Element, string>
): { plain: string; html: string } {
  const runs: TextRun[] = [];
  // What has been copied that a reader would see: text that is not all white
  // space, an expression or an image.
  let copied = 0;
  const doc = root.ownerDocument;
  const view = doc.defaultView!;
  const visit = (node: Node, into: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      if (!range.intersectsNode(node)) return;
      const parent = node.parentElement;
      if (!parent) return;
      const style = view.getComputedStyle(parent);
      if (style.visibility !== 'visible') return;
      const data = (node as Text).data;
      const start = node === range.startContainer ? range.startOffset : 0;
      const end = node === range.endContainer ? range.endOffset : data.length;
      const text = data.slice(start, end);
      if (!text) return;
      if (text.trim()) copied++;
      runs.push({ text, whiteSpace: whiteSpaceOf(style.whiteSpace) });
      into.appendChild(doc.createTextNode(text));
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || !range.intersectsNode(node)) return;
    const el = node as Element;
    const tex = texts.get(el);
    if (tex !== undefined) {
      copied++;
      runs.push({ text: tex, whiteSpace: 'pre' });
      // TeX reads left to right, on a right-to-left page too.
      const span = doc.createElement('span');
      span.dir = 'ltr';
      span.textContent = tex;
      into.appendChild(span);
      return;
    }
    const style = view.getComputedStyle(el);
    const display = style.display;
    // `checkVisibility` also catches the closed part of a <details>; it
    // reports an element with `display: contents` as hidden, having no box.
    // (Safari has it from 17.4.)
    const hidden =
      display !== 'contents' && typeof el.checkVisibility === 'function' && !el.checkVisibility();
    if (display === 'none' || hidden) return;
    if ((style.userSelect || style.webkitUserSelect) === 'none') return;
    const copy = into.appendChild(shallowCopy(el));
    if (el.tagName === 'BR') {
      runs.push({ text: '\n', whiteSpace: 'pre' });
      return;
    }
    if (el.tagName === 'IMG') {
      copied++;
      runs.push({ text: (el as HTMLImageElement).alt, whiteSpace: 'collapse' });
      return;
    }
    const before = { runs: runs.length, copied };
    const cell = display === 'table-cell';
    const block = !cell && !display.startsWith('inline') && display !== 'contents';
    if (block) runs.push({ breaks: 1 });
    el.childNodes.forEach((child) => visit(child, copy));
    // A blank line after a paragraph, a single break after any other block,
    // as the browser's own copy lays them out.
    if (block) runs.push({ breaks: el.tagName === 'P' ? 2 : 1 });
    if (cell) runs.push({ tab: true });
    // An element the selection only reaches into at an edge, and takes
    // nothing visible from, would be an empty shell: the next block, whose
    // start a triple-click ends at, or a heading a drag starts at the end of.
    // An empty element wholly inside the selection, such as an empty table
    // cell, is kept.
    const atEdge = el.contains(range.startContainer) || el.contains(range.endContainer);
    if (atEdge && copied === before.copied) {
      copy.remove();
      runs.length = before.runs;
    }
  };
  const fragment = doc.createDocumentFragment();
  root.childNodes.forEach((child) => visit(child, fragment));

  let content: Node = fragment;
  for (const el of wrappersOf(root)) {
    const shell = shallowCopy(el);
    shell.append(content);
    content = shell;
  }
  const box = doc.createElement('div');
  box.append(content);
  return { plain: joinTextRuns(runs), html: box.innerHTML };
}
