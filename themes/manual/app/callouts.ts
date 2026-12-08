/**
 * How the manual draws a MyST admonition (app/renderers.tsx): the kind of
 * callout it is, the colour family of that kind, the label on its pill, and
 * what its title row shows.
 *
 * The kind is the directive's (`{note}`, `{tip}`, `{warning}` …). A plain
 * `{admonition}` takes the first of its classes that names a kind
 * (`:class: tip`), and the class `rule` makes any admonition a rule.
 *
 * The title row (mystmd 1.15 gives every named kind an `admonitionTitle`
 * child, its default name, e.g. "Note" or "See Also", when the author gives
 * none):
 *   - a kind's callout shows its pill, then the author's title unless that
 *     only repeats the kind's name, or the directive's name when the class
 *     `rule` overrides it (`{warning}` with `:class: rule` shows its pill,
 *     "Rule", alone);
 *   - a plain `{admonition}` shows its title alone, with no pill, and has no
 *     title row when it has no title, unless it is a dropdown: its row,
 *     which opens it, then reads "Details".
 *
 * Plain TypeScript with no imports, so tests/unit runs it under `node --test`.
 */

export type CalloutFamily = 'accent' | 'neutral' | 'caution';

export type CalloutKind =
  | 'note'
  | 'important'
  | 'tip'
  | 'seealso'
  | 'hint'
  | 'rule'
  | 'warning'
  | 'caution'
  | 'attention'
  | 'danger'
  | 'error';

/**
 * Each kind's pill label and colour family (styles/callouts.css):
 *   accent   note and important, on the accent tint;
 *   neutral  tip, see also and hint, on the surface, as is a plain admonition;
 *   caution  rule and the warning kinds, on the caution tint.
 */
export const CALLOUT_KINDS: Record<CalloutKind, { label: string; family: CalloutFamily }> = {
  note: { label: 'Note', family: 'accent' },
  important: { label: 'Important', family: 'accent' },
  tip: { label: 'Tip', family: 'neutral' },
  seealso: { label: 'See also', family: 'neutral' },
  hint: { label: 'Hint', family: 'neutral' },
  rule: { label: 'Rule', family: 'caution' },
  warning: { label: 'Warning', family: 'caution' },
  caution: { label: 'Caution', family: 'caution' },
  attention: { label: 'Attention', family: 'caution' },
  danger: { label: 'Danger', family: 'caution' },
  error: { label: 'Error', family: 'caution' },
};

export type CalloutNode = {
  type?: string;
  kind?: string;
  class?: string;
  value?: string;
  open?: boolean;
  html_id?: string;
  identifier?: string;
  children?: CalloutNode[];
};

export type Callout = {
  /** A key of CALLOUT_KINDS, or `admonition` for a plain admonition. */
  kind: CalloutKind | 'admonition';
  family: CalloutFamily;
  /** The pill's text, or undefined for a plain admonition. */
  pill?: string;
  /** The title's inline nodes, when the title row shows the title. */
  title?: CalloutNode[];
  /** The nodes after the title. */
  body: CalloutNode[];
  /** `:class: dropdown`: drawn as a native <details>. */
  dropdown: boolean;
  /** `:open:` on a dropdown. */
  open: boolean;
  /** The label's id, so that a cross-reference lands on the callout. */
  id?: string;
  /** The author's classes that name no kind and are not `dropdown`. */
  classes: string[];
};

const isKind = (name?: string): name is CalloutKind =>
  !!name && Object.prototype.hasOwnProperty.call(CALLOUT_KINDS, name);

/** A node's text, as myst-common's `toText` gives it. */
function textOf(node: CalloutNode): string {
  if (typeof node.value === 'string') return node.value;
  return (node.children ?? []).map(textOf).join('');
}

/**
 * Two names read the same: alike but for letter case and white space, so
 * "See Also" is the pill "See also". Digits and punctuation count, so
 * "Rule 1" and "Warning!" are titles of their own.
 */
const sameName = (a: string, b: string) => {
  const plain = (text: string) => text.toLowerCase().replace(/\s+/g, ' ').trim();
  return plain(a) === plain(b);
};

export function calloutOf(node: CalloutNode): Callout {
  const classes = [...new Set((node.class ?? '').split(/\s+/).filter(Boolean))];
  const lower = classes.map((c) => c.toLowerCase());
  const kind: Callout['kind'] = lower.includes('rule')
    ? 'rule'
    : isKind(node.kind)
      ? node.kind
      : (lower.find(isKind) ?? 'admonition');

  const [first, ...rest] = node.children ?? [];
  const titled = first?.type === 'admonitionTitle';
  const body = titled ? rest : (node.children ?? []);
  const text = titled ? textOf(first).trim() : '';

  const dropdown = lower.includes('dropdown');
  let pill: string | undefined;
  let title: CalloutNode[] | undefined;
  if (kind === 'admonition') {
    if (text) title = first.children ?? [];
    // A dropdown opens from its title row, so it always has one.
    else if (dropdown) title = [{ type: 'text', value: 'Details' }];
  } else {
    pill = CALLOUT_KINDS[kind].label;
    // mystmd's default title is the directive's name, which `rule` replaces.
    const names = isKind(node.kind) ? [pill, CALLOUT_KINDS[node.kind].label] : [pill];
    if (text && !names.some((name) => sameName(text, name))) title = first.children ?? [];
  }

  return {
    kind,
    family: kind === 'admonition' ? 'neutral' : CALLOUT_KINDS[kind].family,
    pill,
    title,
    body,
    dropdown,
    open: node.open === true,
    id: node.html_id || node.identifier || undefined,
    classes: classes.filter((_, i) => lower[i] !== 'dropdown' && !isKind(lower[i])),
  };
}
