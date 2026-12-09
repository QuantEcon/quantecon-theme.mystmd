import React, { useState } from 'react';
import { useThemeSwitcher } from '@myst-theme/providers';
import classNames from 'classnames';
import type { ColorSchemeChoice } from '../colorScheme';
import { useColorSchemeChoice } from '../colorScheme';
import { nextColorSchemeChoice } from '../colorSchemeCore';

const LABELS: Record<ColorSchemeChoice, string> = {
  light: 'Colour scheme: light',
  dark: 'Colour scheme: dark',
  auto: 'Colour scheme: Auto, following the system',
};

/**
 * The shared colour-scheme toggle: one button. By default it switches between
 * light and dark, as upstream's `nextTheme` does. With `auto` it steps light,
 * dark, Auto (follow the operating system) and round again; Auto needs the
 * Document's `defaultColorScheme`, which provides the state it reads.
 *
 * The theme brings its own look: `className` for the button and `icons` for
 * each state. It must also import ../styles/color-scheme.css, which picks the
 * state on show from <html> (the scheme's class two-way, `data-color-scheme`
 * with Auto), as the blocking loader sets them before first paint. So the
 * server renders the same markup for every reader and nothing changes at
 * hydration, as with the book's own toggle.
 *
 * The button's name carries the state ("Colour scheme: dark"): every state's
 * label is in the markup and the stylesheet shows one, out of sight. A name
 * that changes on a focused button is not announced reliably, so a polite
 * status region beside it announces the new state after each press.
 *
 * Neither the lecture nor the book theme uses it: each keeps its own button.
 */
export function ColorSchemeToggle({
  auto = false,
  className,
  icons,
}: {
  auto?: boolean;
  className?: string;
  icons: { light: React.ReactNode; dark: React.ReactNode; auto?: React.ReactNode };
}) {
  const colorScheme = useColorSchemeChoice();
  const { nextTheme } = useThemeSwitcher();
  const [announced, setAnnounced] = useState('');
  const threeWay = auto && colorScheme !== null;
  const states: ColorSchemeChoice[] = threeWay ? ['light', 'dark', 'auto'] : ['light', 'dark'];

  const onClick = () => {
    if (!colorScheme) {
      // No site default, so upstream's hook holds the state: two-way only.
      nextTheme();
      return;
    }
    const { shown, scheme } = colorScheme;
    if (!shown || !scheme) return;
    const next = nextColorSchemeChoice(shown, scheme, threeWay);
    colorScheme.choose(next);
    setAnnounced(LABELS[next]);
  };

  return (
    <>
      <button
        type="button"
        className={classNames(
          'quantecon-color-scheme',
          threeWay ? 'quantecon-color-scheme--auto' : 'quantecon-color-scheme--two-way',
          className,
        )}
        onClick={onClick}
      >
        {states.map((state) => (
          <span key={state} className="quantecon-color-scheme__state" data-scheme={state}>
            <span aria-hidden="true">{icons[state]}</span>
            <span className="quantecon-color-scheme__label">{LABELS[state]}</span>
          </span>
        ))}
      </button>
      <span className="quantecon-color-scheme__status" role="status" aria-live="polite">
        {announced}
      </span>
    </>
  );
}
