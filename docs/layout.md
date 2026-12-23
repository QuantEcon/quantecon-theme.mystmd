# Layout

The page chrome, matched to the deployed Sphinx lecture sites.

## Header

A fixed 50px toolbar. On the left: the contents-drawer toggle, a Home link to
the site root, and the QuantEcon logo, which links to quantecon.org; below
1280px, on a page with sections, the "On this page" button follows it. On the
right: the search trigger, the full-screen toggle, the font-size control, the
dark-mode toggle, and — each only when it is configured — downloads (when the
project or the page declares any), the live-compute control, the launch button
and the language switcher, with a GitHub link beside them. The toolbar carries
no site title. Below `md` the full-screen toggle is hidden, and downloads,
launch, GitHub and the font-size control move into an overflow menu.
`hide_search: true` (site-wide or on a page) removes the search trigger and its
Ctrl+K (⌘K on a Mac) shortcut.

The font-size control has three steps for the root size: `0.9rem`, the
browser's own size and `1.1rem`, so a reader's browser text-size setting still
applies. The choice is kept in the browser's `localStorage`
(`quantecon:font-size`) and applies on every page of the site and on later
visits, from the first paint; choosing the middle step again clears it. The
key is per origin, not per site: lecture sites served from one origin under
different paths (project sites on one GitHub Pages host, say) share one choice,
while sites on different subdomains do not. It holds a step name, `small` or
`large`, not a size. Renaming the key would reset every reader's choice unless
the head script also read the old one. In the overflow menu its two steps are
menu items, which the arrow keys reach.

"Download PDF", beside downloads on the toolbar and in the overflow menu below
`md`, prints the page; the browser's print dialog saves it as a PDF, which is
how the Sphinx lecture sites offer a PDF of the page. Unlike downloads it needs
no configuration and is on every page, though not without JavaScript, which it
needs to open the dialog. On paper the page is its content: the toolbar, the
contents drawer, the "On this page" outline, the back-to-top link and any open
menu or tooltip are left out, code and text outputs wrap rather than scroll,
and the site footer, with its licence notice, closes the page. It prints in
the light scheme whatever the reader's, from the button or the browser's own
print, as paper is white.

Below the toolbar, the page header carries the title, the author line, the
translator credit and the "Last changed" control, above a QuantEcon blue rule.

## Contents drawer

The site table of contents is an off-canvas drawer, toggled from the header. It
is built on the native Popover API, so it opens without JavaScript and closes
when the search dialog opens. `hide_toc: true` (site-wide or on a page) removes
it and its toggle. When the page being read is listed in the drawer, its entry
is marked `aria-current="page"` and shown at full opacity, one weight step
heavier than the entries beside it, and opening the drawer scrolls it into
view. The home page, which the drawer leaves out, and pages below the drawer's
two levels get no mark, and no other entry is marked in their place.

`persistent_sidebar: true` (site-wide) makes the drawer remember, in the
browser's `localStorage` under `quantecon:sidebar`, whether the reader left it
open. On viewports at least 1314px wide, the width from which the open drawer
covers none of the reading column, it then opens already in place on the next
page, and a click or text selection in the article no longer closes it: the
toggle and Escape do. Opening search still closes it, without being remembered,
so a lecture reached through search opens with the drawer in place. Below
1314px the drawer behaves as without the option: it loads closed and closes at
a click outside it. Without the option nothing is stored.

The stored value is `"open"` or `"closed"`. `localStorage` belongs to the
origin, not to the site, so every site on one origin that sets the option
shares one remembered state: project sites under one GitHub Pages host
(`<owner>.github.io/<repo>/`) open and close the drawer together. Renaming the
key in a later release would lose every reader's saved choice. The option is
read from `site.options` in `myst.yml` only; a page's front matter cannot set
it, and `myst start` and `myst build --html` print a warning naming any page
that tries.

## "On this page"

The right-hand outline is pinned (`position: fixed` in the margin column),
lists **h2, h3 and h4** headings with their section numbers when numbering is
on, and marks the section being read in QuantEcon blue, bold, with an inset
rule (`aria-current="location"`). Each level is indented one step further than
the one above it. h5 and deeper are not listed. The rule is the Sphinx
scrollspy's: a section is current once its heading has passed 120px from the
top, and the last section is current at the bottom of the page. Past the
viewport height the panel scrolls internally behind a fade.

Sub-lists collapse to the current branch as the Sphinx panel does under
`contents_autoexpand`, at every depth: only the sections show until you scroll
into one, its subsections then expand, and an h3's h4s expand once that h3 or
one of those h4s is current. Ancestors of the current entry are expanded but
not marked — exactly one entry is marked at a time.

On a landing page that carries a `{tableofcontents}` directive, the TOC's
section titles are headings too, so they are listed here and can be linked to
by fragment.

Below 1280px, where there is no margin column, the outline is a button on the
toolbar instead, straight after the logo: one or the other at every width,
never both. It opens the same list as a menu under the toolbar, with the same
entry marked and the same sub-lists open. From 768px the button is labelled
"On this page"; below that, as on a phone, it is an icon with that name. The
label fits beside the toolbar's full set of controls; with larger text or a
connected kernel as well, it can end in an ellipsis below about 830px. The menu
is 380px wide, or on a phone the screen's width less 12px a side with taller
rows, and scrolls inside itself when the list is longer than the window.
Choosing an entry goes to the section, moves keyboard focus there and closes the
menu; Escape, a click outside it, the contents drawer, search, another page and
a window widened to 1280px close it too. There is no button on a page with no
headings to list, nor in a browser without JavaScript, which builds the list, or
without the Popover API.

Each entry of the panel, at every level, has a "Copy link to section" button at
the end of its row, like the clipboard icon in the Sphinx panel. It appears
while the entry is hovered and while it has keyboard focus; unlike the Sphinx
icon, it is reached with Tab from the entry's link. It copies the address the
reader is on with that entry's `#anchor` in place of any fragment, so a base
path and the trailing slash a static host adds are kept; a query string is
dropped, as the Sphinx icon drops it. For 1.5 seconds afterwards the icon shows
a tick, or a cross if the browser refused the copy, and screen readers announce
either outcome. Copying does not scroll the page, change the address or change
the marked entry. The button sits over the end of the entry's last
line and takes no room, so no entry moves; where that line runs to the edge of
the panel, its last few characters are hidden while the button shows. Like the
panel, the button is shown only from 1280px (the toolbar's menu holds links
alone), and only to a pointer that can hover or to the keyboard. A touch-only
screen that wide, such as a tablet in landscape, has no hover to show it; how
it should show there is an open question.

## Landing-page table of contents

The `{tableofcontents}` directive renders as the Sphinx lecture sites render
their toctree: each section title from `project.toc` as a heading over a
bulletless list of its lectures, every entry labelled with its number and a
period ("1. About These Lectures") when `numbering.titles` is on, and the bare
title otherwise. The landing page itself is never listed. The theme builds the
list from the site manifest rather than the directive's output, so a lecture
whose title starts with a number is left alone. The whole block is a `nav`
labelled "Table of contents".

## Back to top

A "↑ Top" link in the margin column, visible after 80px of scrolling, as a plain
`#top` fragment link.

## Footer

With no `site.parts.footer` declared, the theme renders a default footer: the
CC BY-SA 4.0 badge and the sentence "Creative Commons License – This work is
licensed under a Creative Commons Attribution-ShareAlike 4.0 International.".
This is the Sphinx sites' licence notice, which every site carried without
configuring anything.

Below it, on every site, is the theme's credit: "A theme by" and QuantEcon's
logo, one link to [quantecon.org](https://quantecon.org) that opens in a new
tab, then "· Made with MyST", a text link to
[MyST's page for that credit](https://mystmd.org/made-with-myst) that opens in
a new tab too, as the manual and book themes have them. Below 600px MyST's
goes on a line of its own. They
follow the site's own footer part too, so a footer part doesn't carry a credit
of its own.

The footer renders at 14.4px, faded to 70% as the Sphinx footer is. Its text
and link colours are darker than the Sphinx values so that what the reader
sees, the colour composited at that opacity, clears WCAG AA on the white page
and on the `#222` dark panel.

`site.parts.footer` names a Markdown file that **replaces** the default
licence notice; the theme's credit still follows it. Set it only to state
different terms:

```yaml
site:
  parts:
    footer: footer.md
```

## Widths

An 800px body column with a 200px margin column on each side at 1280px and up.
Below 1280px the margin column is hidden and the layout is single-column, so
the "On this page" outline is in the margin only from 1280px, and a button on
the toolbar below it; one breakpoint, Tailwind's `xl`, decides which. Between
1280px and 1328px the left track absorbs the shortfall rather than overflowing
the grid.
