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
browser under `quantecon:color-scheme`, as `light`, `dark` or `auto`, and wins
over the site default on every later visit. Light and dark are also written to
`myst:theme`, upstream's key, so that pages on the same site that run
upstream's code open in the same scheme; Auto removes `myst:theme`, so those
pages follow the operating system too. With storage blocked, the page opens in
the site default and the toggle still works on the page. A choice made in
another tab applies at once to the pages open in the others.

**A `myst:theme` on its own is not a choice.** Upstream's code, which the
lecture theme runs while it sets no default, stores the operating system's
light/dark switches under `myst:theme` as though the reader had chosen them. So
a `myst:theme` with no `quantecon:color-scheme` beside it is treated as no
choice, and the site default applies. The cost is that a reader who had chosen
before this change must choose once more. At the time of writing that affects
nobody: the book theme has not been released, and the lecture theme sets no
default. The alternative, honouring a bare `myst:theme`, would leave a reader
whose operating system once switched on the scheme it switched to, and the
site default would never reach them.

**Invalid values.** `default_color_scheme` takes `light`, `dark` or `system`,
in any case. Any other value gives the theme's documented default (light, for
the book theme), and one line on the output of `myst start` or
`myst build --html` and in the browser's console:

```text
default_color_scheme "ligth" is not light, dark or system; the site opens in the theme's default, light.
```

**Auto, for theme authors.** `ColorSchemeToggle`
(`packages/common/components/ColorSchemeToggle.tsx`) is one button that
switches between light and dark. With its `auto` prop it steps light, dark,
Auto (follow the operating system) and round again. It needs the shared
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
