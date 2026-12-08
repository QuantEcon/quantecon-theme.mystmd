import { useThemeSwitcher } from '@myst-theme/providers';

/**
 * Switches between the light and dark schemes, and names the one in use.
 * The reader's choice is saved and wins over the site's default on every
 * later visit (@quantecon/theme-common's colorScheme.tsx).
 *
 * Both names are rendered and styles/shell.css shows the one that matches
 * the class on <html>: the server cannot know the reader's scheme, so
 * markup that depended on it would not match at hydration. With the hidden
 * prefix the accessible name is "Colour theme: Light", which contains the
 * visible word, as speech input needs. On narrow screens the word is
 * hidden visually but stays in the accessible name.
 */
export function ThemeToggle() {
  const { nextTheme } = useThemeSwitcher();
  return (
    <button type="button" className="qm-header-button qm-theme-toggle" onClick={nextTheme}>
      <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M8 2a6 6 0 0 1 0 12z" fill="currentColor" />
      </svg>
      <span className="qm-theme-toggle__label">
        <span className="qm-visually-hidden">Colour theme: </span>
        <span className="qm-theme-toggle__light">Light</span>
        <span className="qm-theme-toggle__dark">Dark</span>
      </span>
    </button>
  );
}
