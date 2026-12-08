import type { TextRun } from './copyMathFormat';
import { joinTextRuns, texForClipboard, whiteSpaceOf } from './copyMathFormat';

/**
 * A `copy` handler that puts each KaTeX expression on the clipboard once, as
 * its TeX, in place of the doubled, line-broken text a browser serialises
 * from KaTeX's two copies (the hidden MathML and the visible HTML). It
 * follows KaTeX's own `contrib/copy-tex`, which is opt-in and cannot be
 * configured, with three differences: a bare number is copied as the number
 * (see ./copyMathFormat.ts), the plain text keeps the selection's paragraph
 * breaks, and the HTML flavour carries the TeX too, rather than both copies.
 *
 *   - A selection that starts or ends inside an expression takes the whole
 *     expression.
 *   - `text/plain` is laid out from the page as the browser's copy would be:
 *     line breaks at block boundaries, nothing that is not rendered, and
 *     nothing under `user-select: none`, such as a display equation's number.
 *   - `text/html` is the selected markup with each expression replaced by the
 *     same TeX, and the same parts left out, so a rich-text paste reads as the
 *     plain text does.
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
  const startMath = closestKatex(range.startContainer);
  if (startMath) range.setStartBefore(startMath);
  const endMath = closestKatex(range.endContainer);
  if (endMath) range.setEndAfter(endMath);

  const ancestor = range.commonAncestorContainer;
  const root =
    ancestor.nodeType === Node.ELEMENT_NODE ? (ancestor as Element) : ancestor.parentElement;
  if (!root) return;
  const maths = Array.from(root.querySelectorAll(KATEX)).filter((el) => range.intersectsNode(el));
  if (maths.length === 0) return;
  const texts = new Map(maths.map((el) => [el, texOf(el)] as const));

  const { plain, html } = serialise(range, root, texts);
  event.clipboardData.setData('text/plain', plain);
  event.clipboardData.setData('text/html', html);
  event.preventDefault();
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
  const doc = root.ownerDocument;
  const view = doc.defaultView!;
  const visit = (node: Node, into: Node) => {
    if (!range.intersectsNode(node)) return;
    if (node.nodeType === Node.TEXT_NODE) {
      const parent = node.parentElement;
      if (!parent) return;
      const style = view.getComputedStyle(parent);
      if (style.visibility !== 'visible') return;
      const data = (node as Text).data;
      const start = node === range.startContainer ? range.startOffset : 0;
      const end = node === range.endContainer ? range.endOffset : data.length;
      const text = data.slice(start, end);
      runs.push({ text, whiteSpace: whiteSpaceOf(style.whiteSpace) });
      into.appendChild(doc.createTextNode(text));
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    const tex = texts.get(el);
    if (tex !== undefined) {
      runs.push({ text: tex, whiteSpace: 'pre' });
      into.appendChild(doc.createTextNode(tex));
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
    const copy = into.appendChild(el.cloneNode(false));
    if (el.tagName === 'BR') {
      runs.push({ text: '\n', whiteSpace: 'pre' });
      return;
    }
    if (el.tagName === 'IMG') {
      runs.push({ text: (el as HTMLImageElement).alt, whiteSpace: 'collapse' });
      return;
    }
    const cell = display === 'table-cell';
    const block = !cell && !display.startsWith('inline') && display !== 'contents';
    if (block) runs.push({ breaks: 1 });
    el.childNodes.forEach((child) => visit(child, copy));
    // A blank line after a paragraph, a single break after any other block,
    // as the browser's own copy lays them out.
    if (block) runs.push({ breaks: el.tagName === 'P' ? 2 : 1 });
    if (cell) runs.push({ tab: true });
  };
  const fragment = doc.createDocumentFragment();
  root.childNodes.forEach((child) => visit(child, fragment));

  // Rows and cells copied without their table are dropped when the paste
  // target parses the HTML, so a selection of rows takes the table's
  // elements around it, as the browser's own copy does.
  let content: Node = fragment;
  const table = root.closest('table');
  for (let el: Element | null = root; table && el; el = el.parentElement) {
    if (!/^(TABLE|THEAD|TBODY|TFOOT|TR)$/.test(el.tagName)) break;
    const shell = el.cloneNode(false) as Element;
    shell.append(content);
    content = shell;
    if (el === table) break;
  }
  const box = doc.createElement('div');
  box.append(content);
  return { plain: joinTextRuns(runs), html: box.innerHTML };
}
