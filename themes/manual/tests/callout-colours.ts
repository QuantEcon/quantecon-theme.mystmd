/**
 * The tokens each callout is drawn with (styles/callouts.css), by kind:
 * its background and border, its pill's text (and fill, where it has one),
 * and its title row's text. `admonition` is a plain admonition, which has
 * no pill.
 *
 * tests/unit/contrast.test.mjs checks every pill and title colour against
 * its background; tests/e2e/callouts.spec.ts checks the rendered callouts
 * against the same tokens, in both colour modes.
 *
 * Plain TypeScript with no imports, so tests/unit reads it under
 * `node --test`.
 */

export type CalloutColours = {
  background: string;
  border: string;
  /** The pill's text and outline. */
  pill?: string;
  /** The pill's fill, where it is filled. */
  pillBackground?: string;
  title: string;
};

const accent: CalloutColours = { background: 'accent-soft', border: 'accent-rule', pill: 'accent-strong', title: 'fg' };
const neutral: CalloutColours = { background: 'surface', border: 'rule', pill: 'muted', title: 'fg' };
const caution: CalloutColours = { background: 'caution-soft', border: 'caution-rule', pill: 'caution', title: 'fg' };

export const CALLOUT_COLOURS: Record<string, CalloutColours> = {
  note: accent,
  important: { ...accent, border: 'accent', pill: 'accent-soft', pillBackground: 'accent-strong' },
  tip: neutral,
  seealso: neutral,
  hint: neutral,
  admonition: { background: 'surface', border: 'rule', title: 'fg' },
  rule: { ...caution, title: 'caution' },
  warning: caution,
  caution,
  attention: caution,
  danger: caution,
  error: caution,
};
