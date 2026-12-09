# Dark mode

The header's theme toggle switches between light and dark, honouring the
system preference until the reader chooses. The dark theme uses a `#222` ground
and white text, with dark values for every colour token: links white, the code palette's dark variant, the `seoul256` dark
colours, `#6cb6ff` for the active "On this page" entry and the amber stderr
fold. The choice persists in the browser.

`#222` was taken from the book theme's own dark ground, but that was its
palette before 0.22.0; the release the lecture repositories pin has a
navy-charcoal one. Which palette this theme should use is an open design
question (#187), so the two do not match today.

## Shared colour-scheme code: the reader's choice, invalid values and Auto

What follows applies to a theme that sets a default colour scheme, through the
shared code in `packages/common` (`colorSchemeCore.ts`, `colorScheme.tsx`):
the book theme today. The lecture theme does not set one yet, so it still runs
upstream's colour-scheme code, as described above.

**How a choice is stored.** A reader's choice with the toggle is stored in the
browser under `myst:theme`, as `light` or `dark`, the key and values
upstream's code uses, and wins over the site default on every later visit.
Choosing Auto removes the key, so the page takes the site default again. A
`light` or `dark` stored there by upstream's toggle, on a lecture site on the
same origin, say, counts as a choice too: no reader loses the choice they
made, and the lecture and book themes cannot disagree on one site. Anything
else stored there is no choice. With storage blocked, the page opens in the
site default and the toggle still works on the page. A choice made in another
tab applies at once to the pages open in the others.

**What the operating system picks.** This code never stores the scheme the
operating system picks: only a reader's press of the toggle is stored.
Upstream's code, which the lecture theme runs until it sets a default
(#363), does: it stores the operating system's light/dark switches under
`myst:theme` as though the reader had chosen them. So a lecture reader whose
operating system switched may carry that scheme to a page with a default,
where it counts as their choice until they choose with the toggle. That is
the accepted cost of sharing the key with upstream.

**Invalid values.** `default_color_scheme` takes `light`, `dark` or `system`,
in any case. Any other value gives the theme's documented default (light, for
the book theme), and one line on the output of `myst start` or
`myst build --html` and in the browser's console:

```text
default_color_scheme "ligth" is not light, dark or system; the site opens in the theme's default, light.
```

**Auto, for theme authors.** `ColorSchemeToggle`
(`packages/common/components/ColorSchemeToggle.tsx`) is one button that
switches between light and dark. With its `auto` prop, on a site whose
default is `system`, it steps light, dark, Auto (follow the operating system)
and round again. A site cannot have both a fixed default and an Auto option:
with a light or dark default the toggle stays two-way, `auto` or not. Auto is
stored as no value, so on a fixed-default site the next page would open in
the default, not follow the operating system. It needs the shared
`Document`'s `defaultColorScheme` and the stylesheet
`packages/common/styles/color-scheme.css`, which shows each state's icon and
label from `<html>`, so the right state is on show before first paint. Where
`<html>` has no scheme class, with JavaScript off or the inline loader
blocked by a content security policy, the stylesheet shows the light state,
as the page is then drawn in its light styles, so the button always has a
name; once the page hydrates, its state comes from the stored choice and the
default. The button's accessible name carries the state ("Colour scheme:
dark"), Enter and Space step it, and a polite status region announces each
new state, with a site default or without. Its `labels` prop
(`{ light, dark, auto }`) replaces any of the English labels, for a
translated edition; a label left out or empty keeps the English one. The
lecture and book themes keep their own two-way buttons and do not turn Auto
on.
