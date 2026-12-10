import React, { useState } from 'react';
import { Theme, useThemeSwitcher } from '@myst-theme/providers';
import classNames from 'classnames';
import type { ColorSchemeChoice } from '../colorScheme';
import { useColorSchemeChoice } from '../colorScheme';
import type { ColorSchemeLabels } from '../colorSchemeCore';
import { colorSchemeLabels, nextColorSchemeChoice, offersAuto } from '../colorSchemeCore';

/**
 * The shared colour-scheme toggle: one button. By default it switches between
 * light and dark, as upstream's `nextTheme` does. With `auto`, on a site
 * whose default is `system` (the Document's `defaultColorScheme`, which
 * provides the state it reads), it steps light, dark, Auto (follow the
 * operating system) and round again. Auto is stored as no value, so on a
 * site with a light or dark default the next page would open in that
 * default, not follow the system: there the toggle stays two-way.
 *
 * The theme brings its own look: `className` for the button and `icons` for
 * each state. It must also import ../styles/color-scheme.css, which picks the
 * state on show from <html> (the scheme's class two-way, `data-color-scheme`
 * with Auto), as the blocking loader sets them before first paint. So the
 * server renders the same markup for every reader and nothing changes at
 * hydration, as with the book's own toggle.
 *
 * The button's name carries the state ("Colour scheme: dark"): every state's
 * label is in the markup and the stylesheet shows one, out of sight, the
 * light one where <html> has no scheme class. A name that changes on a
 * focused button is not announced reliably, so a polite status region beside
 * it announces the new state after each press, two-way or three-way, with a
 * site default or without. `labels` replaces any of the English labels, for
 * a translated edition.
 *
 * Neither the lecture nor the book theme uses it: each keeps its own button.
 */
export function ColorSchemeToggle({
  auto = false,
  className,
  icons,
  labels,
}: {
  /** Offer Auto as a third state, where the site default is `system`. */
  auto?: boolean;
  className?: string;
  icons: { light: React.ReactNode; dark: React.ReactNode; auto?: React.ReactNode };
  /** Each state's label, the English one where a state has none. */
  labels?: Partial<ColorSchemeLabels>;
}) {
  const colorScheme = useColorSchemeChoice();
  const { theme, nextTheme } = useThemeSwitcher();
  const names = colorSchemeLabels(labels);
  const [announced, setAnnounced] = useState('');
  const threeWay = offersAuto(auto, colorScheme?.defaultScheme);
  const states: ColorSchemeChoice[] = threeWay ? ['light', 'dark', 'auto'] : ['light', 'dark'];

  const onClick = () => {
    if (!colorScheme) {
      // No site default, so upstream's hook holds the state: two-way only.
      // `nextTheme` goes to dark from light and to light from anything else.
      nextTheme();
      setAnnounced(names[theme === Theme.light ? 'dark' : 'light']);
      return;
    }
    const { shown, scheme } = colorScheme;
    if (!shown || !scheme) return;
    const next = nextColorSchemeChoice(shown, scheme, threeWay);
    colorScheme.choose(next);
    setAnnounced(names[next]);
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
            <span className="quantecon-color-scheme__label">{names[state]}</span>
          </span>
        ))}
      </button>
      <span className="quantecon-color-scheme__status" role="status" aria-live="polite">
        {announced}
      </span>
    </>
  );
}
