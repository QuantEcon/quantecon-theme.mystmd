import type { ReactNode } from 'react';
import { ColorSchemeToggle } from '@quantecon/theme-common/components/ColorSchemeToggle';

/**
 * Each state's accessible name. The prefix is not drawn; each name contains
 * the word the button shows, as speech input needs. The shared toggle
 * announces the new name after a press.
 */
const LABELS = {
  light: 'Colour theme: Light',
  dark: 'Colour theme: Dark',
  auto: 'Colour theme: Auto, following the system',
};

/** Light and dark: a circle, half filled. */
function SchemeIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8 2a6 6 0 0 1 0 12z" fill="currentColor" />
    </svg>
  );
}

/** Auto: a screen on a stand, half filled, for the system's scheme. */
function AutoIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <rect x="1.75" y="2.25" width="12.5" height="8.5" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8 2.25h4.75a1.5 1.5 0 0 1 1.5 1.5v5.5a1.5 1.5 0 0 1-1.5 1.5H8z" fill="currentColor" />
      <path d="M8 10.75v2.5M5 13.75h6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** What the button draws in one state: its icon and its word. */
function Face({ icon, word }: { icon: ReactNode; word: string }) {
  return (
    <span className="qm-theme-toggle__face">
      {icon}
      <span className="qm-theme-toggle__word">{word}</span>
    </span>
  );
}

/**
 * The colour toggle, which names the scheme in use: the shared
 * ColorSchemeToggle (@quantecon/theme-common) with Auto turned on. On a site
 * whose `default_color_scheme` is `system` it steps Light, Dark, Auto
 * (follow the operating system, live) and round again, and shows Auto until
 * the reader chooses. With a light or dark default it switches between the
 * two: Auto is stored as no choice, so the next page would open in that
 * default rather than follow the system. The reader's choice is saved and
 * wins over the default on every later visit
 * (@quantecon/theme-common's colorScheme.tsx).
 *
 * Every state is rendered, and the shared stylesheet
 * (packages/common/styles/color-scheme.css) shows the one that matches
 * <html>, which the blocking loader sets before first paint: the server
 * cannot know the reader's scheme, so markup that depended on it would not
 * match at hydration. The drawn icon and word are hidden from assistive
 * technology, and the state's label names the button. Below 480px the word
 * is not drawn (styles/shell.css); the name keeps it.
 */
export function ThemeToggle() {
  return (
    <ColorSchemeToggle
      auto
      className="qm-header-button qm-theme-toggle"
      labels={LABELS}
      icons={{
        light: <Face icon={<SchemeIcon />} word="Light" />,
        dark: <Face icon={<SchemeIcon />} word="Dark" />,
        auto: <Face icon={<AutoIcon />} word="Auto" />,
      }}
    />
  );
}
