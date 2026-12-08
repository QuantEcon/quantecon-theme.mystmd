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
