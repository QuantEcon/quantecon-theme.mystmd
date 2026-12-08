/**
 * The clipboard text for a selection that holds KaTeX maths, with no DOM:
 * the pure half of ./copyMath.ts, kept apart so it runs under `node --test`.
 *
 * KaTeX renders each expression twice, a visually hidden MathML copy for
 * screen readers and the visible HTML, and a plain copy serialises both, so
 * every expression pastes twice and split across lines. The copy handler
 * writes each expression once instead, as the TeX it was written in.
 */

/**
 * A bare number, as mystmd's `replaceNumber` matches one: such an expression
 * reads as prose, so it is copied without delimiters.
 */
const BARE_NUMBER = /^[+-]?[0-9.]+$/;

/**
 * One expression as it goes on the clipboard: display maths as `$$…$$`, a
 * bare number as the number, and any other inline maths as `$…$`. `tex` is the
 * expression's TeX annotation, so project macros are copied by name, as
 * written.
 */
export function texForClipboard(tex: string, display: boolean): string {
  const t = tex.trim();
  if (!t) return '';
  if (display) return `$$${t}$$`;
  return BARE_NUMBER.test(t) ? t : `$${t}$`;
}

/**
 * How a run of text treats white space, from the computed `white-space` of
 * its element: `collapse` folds every run of spaces, tabs and newlines into
 * one space (`normal`, `nowrap`), `pre-line` folds spaces and tabs but keeps
 * newlines, and `pre` keeps everything (`pre`, `pre-wrap`, `break-spaces`, and
 * the TeX of an expression).
 */
export type WhiteSpace = 'collapse' | 'pre-line' | 'pre';

/**
 * The selection flattened in document order: runs of text, required line
 * breaks at block boundaries (2 after a paragraph, 1 around any other block),
 * and a tab after each table cell.
 */
export type TextRun = { text: string; whiteSpace: WhiteSpace } | { breaks: number } | { tab: true };

export function whiteSpaceOf(computed: string): WhiteSpace {
  if (computed === 'normal' || computed === 'nowrap') return 'collapse';
  return computed === 'pre-line' ? 'pre-line' : 'pre';
}

/**
 * Joins the runs into plain text the way a browser's own copy lays out a
 * selection: adjacent breaks merge to the largest required count, breaks
 * and tabs at the start or end are dropped, and collapsible white space at
 * the start or end of a line, or doubled across two runs, goes.
 */
export function joinTextRuns(runs: readonly TextRun[]): string {
  let out = '';
  let breaks = 0;
  let tab = false;
  for (const run of runs) {
    if ('breaks' in run) {
      breaks = Math.max(breaks, run.breaks);
      tab = false;
      continue;
    }
    if ('tab' in run) {
      tab = true;
      continue;
    }
    let text = run.text;
    if (run.whiteSpace === 'collapse') text = text.replace(/[ \t\n\r\f]+/g, ' ');
    else if (run.whiteSpace === 'pre-line') text = text.replace(/[ \t]+/g, ' ');
    if (!text) continue;
    const collapsible = run.whiteSpace !== 'pre';
    // White space alone: one space inside a line, nothing at a line's start,
    // after a space, or where a break or tab is pending.
    if (collapsible && !text.trim()) {
      if (out && !breaks && !tab && !/[\n\t ]$/.test(out)) out += ' ';
      continue;
    }
    if (out && breaks) {
      out = out.replace(/[ \t]+$/, '') + '\n'.repeat(breaks);
    } else if (out && tab && !out.endsWith('\n')) {
      out = out.replace(/ +$/, '') + '\t';
    }
    breaks = 0;
    tab = false;
    if (collapsible && (!out || /[\n\t ]$/.test(out))) text = text.replace(/^ +/, '');
    out += text;
  }
  return out.replace(/[ \t]+$/, '');
}
