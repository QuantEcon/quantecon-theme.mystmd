// The reader's font-size choice: three steps, kept in localStorage so that it
// applies on every page of the site and on every later visit.
//
// FONT_SCALE_SCRIPT applies a stored step before first paint (app/root.tsx
// inlines it in <head>); the toolbar's buttons and the "More actions" items
// (FontScaleListItems.tsx) change it through setFontScaleStep, and both read
// it through the same store, so the two stay in step.
//
// The size is a `:root { font-size }` rule in a <style> element of its own,
// not an inline style on <html>. React renders <html> with a `style` of its
// own (`scroll-padding`), so a font size written into that attribute before
// hydration is an attribute mismatch, which a development build reports, and
// which a hydration recovery would wipe by re-creating <html>'s attributes.
// React leaves alone an element it did not render in <head>: it skips one when
// it hydrates, and keeps a <style> when it re-creates the head.
//
// Kept free of React so the stored-value handling and the inline script can be
// unit-tested in isolation (see tests/unit/font-scale.test.mjs).

/**
 * The localStorage key, namespaced as upstream's colour theme (`myst:theme`)
 * is. Per origin, so every site on one origin shares it. Renaming it resets
 * every reader's stored choice unless FONT_SCALE_SCRIPT also reads the old key.
 */
export const FONT_SCALE_STORAGE_KEY = 'quantecon:font-size';

/** The id of the <style> element that carries a chosen size. */
export const FONT_SCALE_STYLE_ID = 'qe-font-scale';

/**
 * The steps, smallest first. The middle one is the browser's own size: no rule
 * at all, so the root stays rem-based and the reader's browser text-size
 * setting still applies. Choosing it again clears the stored value rather than
 * storing it.
 */
export const FONT_SCALE_STEPS = [
  { name: 'small', size: '0.9rem' },
  { name: 'default', size: null },
  { name: 'large', size: '1.1rem' },
] as const;

export const DEFAULT_FONT_SCALE_STEP = 1;
export const LARGEST_FONT_SCALE_STEP = FONT_SCALE_STEPS.length - 1;

/** The step a stored value names; anything else is no stored choice. */
export function stepFromStored(value: string | null): number {
  const step = FONT_SCALE_STEPS.findIndex((s) => s.size !== null && s.name === value);
  return step === -1 ? DEFAULT_FONT_SCALE_STEP : step;
}

const sizeOfStored = FONT_SCALE_STEPS.filter((s) => s.size !== null)
  .map((s) => `v===${JSON.stringify(s.name)}?${JSON.stringify(s.size)}:`)
  .join('');

/**
 * Runs in <head> before the body is parsed, so a stored size is in place for
 * the first paint and before hydration. A storage failure (blocked by the
 * browser, or a value it doesn't recognise) leaves the default size.
 */
export const FONT_SCALE_SCRIPT =
  `(function(){try{var v=localStorage.getItem(${JSON.stringify(FONT_SCALE_STORAGE_KEY)});` +
  `var s=${sizeOfStored}null;if(!s)return;` +
  `var e=document.getElementById(${JSON.stringify(FONT_SCALE_STYLE_ID)})||` +
  `document.head.appendChild(document.createElement('style'));` +
  `e.id=${JSON.stringify(FONT_SCALE_STYLE_ID)};e.textContent=':root{font-size:'+s+'}'}catch(e){}})();`;

let current: number | undefined;
const listeners = new Set<() => void>();

function readStoredStep(): number {
  try {
    return stepFromStored(localStorage.getItem(FONT_SCALE_STORAGE_KEY));
  } catch {
    return DEFAULT_FONT_SCALE_STEP;
  }
}

/** The current step: the stored one (what the head script applied) until a reader chooses. */
export function getFontScaleStep(): number {
  if (current === undefined) current = readStoredStep();
  return current;
}

export function subscribeFontScale(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function applyFontScaleStep(step: number): void {
  const size = FONT_SCALE_STEPS[step].size;
  const existing = document.getElementById(FONT_SCALE_STYLE_ID);
  if (size === null) {
    existing?.remove();
    return;
  }
  const style = existing ?? document.head.appendChild(document.createElement('style'));
  style.id = FONT_SCALE_STYLE_ID;
  style.textContent = `:root{font-size:${size}}`;
}

/** Applies a step, stores it (or clears the stored one), and tells every control. */
export function setFontScaleStep(step: number): void {
  const next = Math.min(Math.max(step, 0), LARGEST_FONT_SCALE_STEP);
  if (next === getFontScaleStep()) return;
  current = next;
  applyFontScaleStep(next);
  try {
    if (next === DEFAULT_FONT_SCALE_STEP) localStorage.removeItem(FONT_SCALE_STORAGE_KEY);
    else localStorage.setItem(FONT_SCALE_STORAGE_KEY, FONT_SCALE_STEPS[next].name);
  } catch {
    // Not kept: the size still holds on this page and across client-side
    // navigation from it, but a reload is back at the default.
  }
  listeners.forEach((listener) => listener());
}
