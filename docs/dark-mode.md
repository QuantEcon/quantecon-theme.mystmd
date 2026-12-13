# Dark mode

The header's theme toggle switches between light and dark, honouring the
system preference until the reader chooses, unless the site sets a default
(below). The dark theme uses a `#222` ground
and white text, with dark values for every colour token: links white, the code palette's dark variant, the `seoul256` dark
colours, `#6cb6ff` for the active "On this page" entry and the amber stderr
fold. The choice persists in the browser.

`#222` was taken from the book theme's own dark ground, but that was its
palette before 0.22.0; the release the lecture repositories pin has a
navy-charcoal one. Which palette this theme should use is an open design
question (#187), so the two do not match today.

## The scheme a page opens in

`default_color_scheme` in `site.options` sets the scheme a page opens in until
the reader chooses one: `light`, `dark`, or `system` to follow the operating
system. It is applied in the `<head>`, before the page paints, so there is no
flash of the other scheme. A reader's choice with the toggle is stored
(`localStorage`, key `myst:theme`) and wins over the default on every later
visit; the default itself is never stored.

Unset, the theme follows the operating system with upstream's own loader, as
it always has. `system` follows it too, with one difference: when the
operating system switches while a page is open, upstream switches the page
and stores the new scheme as though the reader had chosen it, even over a
choice they made, where `system` follows the switch only until the reader
chooses, and stores nothing. The book theme reads the same option, and opens
light when it is unset.

## Images

In dark mode the images in the content sit on white: figures, `{image}` and
markdown images, and plot outputs. They are drawn for a white page, and one
with a transparent background, such as a TikZ drawing, a commutative diagram
or a plot saved with `transparent=True`, would otherwise lose its black lines
and labels on the dark ground; an opaque image looks the same either way. The
theme's own images keep their own: the "On this page" logo, which has a dark
variant, and the footer's licence badge. It is a style, not an option.

## Shared colour-scheme code: the reader's choice, invalid values and Auto

What follows applies wherever a default colour scheme is set, through the
shared code in `packages/common` (`colorSchemeCore.ts`, `colorScheme.tsx`):
always in the book and manual themes, and in the lecture theme on a site that
sets `default_color_scheme`. A lecture site that sets none still runs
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
Upstream's code, which the lecture theme runs on a site that sets no default,
does: it stores the operating system's light/dark switches under
`myst:theme` as though the reader had chosen them. So a lecture reader whose
operating system switched may carry that scheme to a page with a default,
where it counts as their choice until they choose with the toggle. That is
the accepted cost of sharing the key with upstream.

**Invalid values.** `default_color_scheme` takes `light`, `dark` or `system`,
in any case. Any other value gives the theme's documented default (light for
the book theme; for the lecture theme, the operating system's scheme, as when
the option is unset), and one line on the output of `myst start` or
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
on. The manual theme's header toggle is this one, with `auto` on
(`themes/manual/app/components/ThemeToggle.tsx`).
