# Changelog — QuantEcon manual theme

All notable changes to the manual theme (`themes/manual`, released as
`quantecon-theme-manual.zip` on `manual-vX.Y.Z` tags) are recorded here, in the
[Keep a Changelog](https://keepachangelog.com/) format. The lecture and book
themes keep their own changelogs in `themes/lecture/CHANGELOG.md` and
`themes/book/CHANGELOG.md`.

## [Unreleased]

### Added

- The class `dark-light`, for a figure drawn for both modes. On an image, a
  figure or a code cell, it takes away the white that figures now sit on in
  dark mode. The
  [dark mode page](https://github.com/QuantEcon/quantecon-theme.mystmd/blob/main/docs/dark-mode.md#images)
  says when to use it
  ([#485](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/485)).

### Fixed

- In dark mode every image in a page sits on white, with 2px corners: a
  figure's, an `{image}`'s and a code cell's plot. One with black lines on a
  transparent background could not be read before. Diagrams drawn into the
  page still take its colours, and light mode does not change
  ([#485](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/485)).

## [0.3.0] - 2026-12-22

> A security release, and plotly.js 4. Charts are drawn with plotly.js
> 4.3.1, which takes plotly.js 2.35's map libraries, and the critical
> maplibre-gl advisory with them, out of the theme. Maps on Mapbox, which
> plotly.js 4 no longer draws, are removed, hence the minor version; other
> maps are still served from the site and framed as before. sanitize-html
> 2.19.0 brings seven fixes to the server's cleaning of notebook outputs.

### Changed

- Plotly charts are drawn with plotly.js 4.3.1, up from 2.35. The theme no
  longer ships plotly.js 2.35's map libraries, maplibre-gl 4.5.2 and
  mapbox-gl 1.13.4, which write attribution HTML into the page unsanitised
  (Dependabot alert 305, GHSA-jrc7-96c5-q579), or the old probe-image-size
  inlined beside them (the code behind alert 334). plotly.js 4 brings
  maplibre-gl 6.20.0 and no mapbox-gl. The build carries one plotly.js, the
  theme's own, and the release dry run fails a zip with a second copy. The
  shared renderer's Plotly renderer, jupyterlab-plotly, takes an empty
  module, as thebe-core does, so its renderer and Lumino code (about
  280 KB), which the manual never calls, stay out.
  A geographic chart's maps are still served from the site, at
  `plotly-topojson/`: from plotly.js 3.5.1 its npm package leaves out
  `dist/topojson/`, so `scripts/topojson.mjs` now writes the 18 maps from
  plotly.js's `dist/plotly-geo-assets.js`, and fails the build unless all 18
  are there. Countries, coastlines, land and ocean are now drawn from
  United Nations geodata, as plotly.js draws them from 3.1.0; lakes, rivers
  and subunits are still Natural Earth's. Antarctica and Oceania join the
  scopes a map can take
  ([#469](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/469)).
- A map is framed as plotly.js 2 framed it, by the figure's own view and
  scope: plotly.js 4 would zoom it to its data by default (`fitbounds`), so
  the theme sets `fitbounds: false` as every geographic subplot's default,
  and a figure that sets its own keeps it. The chart's mode bar has no
  button that sends the chart to Plotly's servers, which plotly.js 4 shows
  by default, unless the figure asks for one (`showSendToCloud`)
  ([#469](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/469)).

### Removed

- Maps on Mapbox. plotly.js 4 no longer draws `scattermapbox`,
  `densitymapbox` or `choroplethmapbox`, which plotly.js 2.35 deprecated in
  favour of `scattermap`, `densitymap` and `choroplethmap`; it would draw
  such a chart as empty axes. A chart with one of them is not drawn, and its
  frame says "This chart could not be drawn."
  ([#469](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/469)).

### Dependencies

- `sanitize-html` 2.18.2 → 2.19.0
  ([#463](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/463)),
  with the root `overrides` floor now `^2.19.0`
  ([#474](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/474)).
  The theme's server uses it to clean a notebook's HTML outputs
  (`app/outputHtml.server.ts`); the browser bundle doesn't carry it. 2.19.0
  fixes seven advisories; the lecture theme's changelog lists them.
- `nanoid` 4.0.2 → 5.1.16, with the copy under `myst-directives` (5.1.11)
  merged into it, by a root `overrides` entry for `nanoid@^4.0.0`. It reaches
  the bundle through `myst-common` and through the MyST demo's parser, which
  loads only on a page with a `{myst}` demo; the build now carries one copy of
  nanoid 5 (5.1.16) where it carried two (5.1.16 and 5.1.11), and nothing else
  in it changes. Every call passes the default size or a fixed one, so the
  sizes the advisories need never arise. Advisories: GHSA-xwg4-73v4-xw9w,
  GHSA-2v37-7h3g-55p8 and GHSA-28wg-ghj8-5hjv (high), GHSA-mwcw-c2x4-8c55
  (medium); the lecture theme's changelog has the detail
  ([#473](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/473)).

## [0.2.2] - 2026-12-15

> A small release: the footer credits MyST as well as QuantEcon, as the book
> theme's colophon does from book-v0.1.1.

### Added

- The footer credits MyST as well as QuantEcon: "A theme by QuantEcon · Made
  with MyST", the second a plain text link, in the credit's muted colour and
  size, to the MyST project's page for that credit
  (https://mystmd.org/made-with-myst), opening in a new tab, as the book
  theme's colophon has it (the shared
  `packages/common/components/MadeWithMyst.tsx`). The credits now go under
  the footer's text below 720px, not 600px, so the text keeps the footer's
  width where the two would have shared it; below 600px MyST's goes on a line
  of its own under QuantEcon's
  ([#434](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/434)).

## [0.2.1] - 2026-12-13

> A fix release: 0.2.0 drew no notebook cell outputs. 0.2.1 draws them,
> prepared on the server with nothing loaded from another site but what an
> output names itself. The bundle grows from about 12 MB to about 20 MB,
> mostly plotly.js and its map files, which a reader fetches only on a page
> with a chart.

### Fixed

- A code cell's outputs are drawn. 0.2.0 registered no renderer for them, so
  a manual built with `myst build --execute`, or written as notebooks saved
  with their outputs, showed each cell's code and nothing it printed: the
  operations manual, moving to mystmd, lost a solution's result, a Plotly
  chart and a demo's `!ls`. The theme now registers the output renderers of
  `@myst-theme/jupyter`, as the lecture and book themes do, without their
  live compute, and draws each output in a frame under its code: plain text,
  what a cell printed and a traceback in the code face, with a warning and a
  traceback on the caution tint and their ANSI colours in the manual's
  tokens; PNG, JPEG, GIF, BMP and SVG images scaled to the column, with no
  alt text where the output's text is only a repr such as matplotlib's
  `<Figure size …>`; HTML, such as a pandas table, in the page's colours; and
  Plotly charts, named by their title. An output wider than the column
  scrolls in its frame
  ([#415](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/415)).
- A cell's outputs need no script to show, and none asks another site for
  anything but what its author named. The page loader prepares them on the
  server: it reads what mystmd stored in files that the page draws, keeps in
  the page only what is drawn, and sanitises an output's HTML with
  sanitize-html, JupyterLab's sanitiser, to an allowlist that removes every
  script, style sheet, `link`, `meta`, `base`, `iframe`, `frame`, `object` and
  `embed`, every `on*` attribute and `srcdoc`, every `javascript:` URL and
  `data:` URL but an image's, and every style that loads anything, and writes
  it out well formed. HTML that then shows nothing is drawn as its plain text,
  if it has any. A Plotly chart is drawn with plotly.js from the site's own
  files, from Plotly's own output or from the HTML of
  `fig.show(renderer="notebook_connected")`, whose scripts would load
  plotly.js from cdn.plot.ly, and a geographic chart's maps are plotly.js's
  topojson files, which the theme now serves at `plotly-topojson/`. What an
  output still loads from another site is an image, audio or video its HTML
  names by URL, an image or GeoJSON a Plotly figure names by URL, and a tile
  map's tiles
  ([#415](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/415)).
- A notebook's cells are drawn into the page as a Markdown page's blocks
  are, so a notebook is spaced as any other page. The fixture has a notebook
  of outputs, `elements/outputs.ipynb`
  ([#415](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/415)).

## [0.2.0] - 2026-12-13

> The manual theme's second release, from the maintainer's design review of
> 0.1.0. A formula is shown once and code is coloured, both through the
> shared packages the lecture and book themes use; the colour toggle offers
> Auto on a site that follows the system; the contents rail's groups open and
> close, and its scrollbar is quiet; a bar names the page once its title has
> scrolled away; a manual icon marks the header, a site can show its own logo
> at the foot of the contents, and the footer credits the theme to QuantEcon.
> It still needs **mystmd 1.11.0 or later** for `myst build --html`, and
> **Node 22.22 or later**.

### Added

- A page bar. Once a page's title has scrolled up under the header, a slim
  bar under the header names the page as its header does: its contents group
  in muted capitals, then its title ("REVIEWING A LECTURE › How a review
  round works"), or the title alone on a page in no group. It hides again
  when the title is back in view. It is one line high, in the header's
  background with a rule below, as wide as the text, and below 900px the
  width of the window, where the open contents drawer covers it. It takes no
  room in the page, so the text does not move, and it fades in and out, at
  once under reduced motion. A heading or anything else a link leads to
  stops below it, and so does a link in the text that takes focus: while a
  page has the bar, what is in the reading column takes its height, a new
  token, `--qm-page-bar-h`, as a scroll margin. The page's scroll padding is
  still the header's, so the header's controls are never scrolled to as if
  the bar hid them. The home page has none, as
  its title is most often the manual's own name, which the header shows just
  above. It repeats the page header, so it is hidden from assistive
  technology, and it is not printed and never shows without scripts. The
  header's background is now tested for contrast with the words drawn on it,
  over the page and over text
  ([#412](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/412)).
- Syntax colours. Code takes from the shared code palette
  ([#330](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/330)) which
  kinds of token are coloured and which are set bold, and draws them in the
  manual's tokens: keywords, literals and built-ins in green, strings in a
  blue of the accent's hue, numbers and types in the caution amber, function
  and class names in `--qm-accent-strong`, and comments in `--qm-muted`. Two
  tokens are new, `--qm-code-keyword` and `--qm-code-string`. Each colour is
  4.5:1 or more on the code background and on an emphasised line, in both
  modes. Keywords, literals and built-ins are in the 500 weight and comments
  are italic, so they stand apart from numbers and strings without relying
  on colour ([#409](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/409)).
- Auto in the colour toggle. On a site whose `default_color_scheme` is
  `system`, the header's toggle steps Light, Dark and Auto, which follows the
  reader's operating system and changes when it does, and it shows Auto until
  the reader chooses. With a light or dark default it still switches between
  the two: Auto is saved as no choice, so the next page would open in the
  default. The toggle is now the shared one, turned on with its `auto` option:
  a choice of Light or Dark is saved under `myst:theme`, choosing Auto clears
  it, and a status message announces each new state to screen readers. Auto
  has its own icon, a half-filled screen, and below 480px the toggle shows its
  icon alone, with the word kept in its accessible name
  ([#408](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/408), on
  the shared opt-in of
  [#389](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/389) for
  [#373](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/373)).
- Groups in the contents rail open and close from their titles. Each title
  row ends with a chevron and, while the group is closed, its number of
  entries. The new `contents_open` site option lists the groups that start
  open; without it every group does, as before. The current page's group is
  always open, a reader's choices hold as they move between pages (kept in
  the tab's session storage), and the groups open and close without scripts
  too ([#405](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/405)).
- A site's logo at the foot of the contents. The new `logo`, `logo_dark`,
  `logo_alt` and `logo_url` site options, MyST's own names for a site's logo,
  put an image at the foot of the contents rail, centred under a rule, 28px
  tall. It is pinned there: from 900px wide the rail is as tall as the window
  below the header, so the logo is in sight without scrolling on every page,
  and a longer list scrolls above it. Below 900px it is at the foot of the
  drawer, and without scripts it follows the contents. `logo_dark` is shown
  in the dark scheme, and without it `logo` in both. Without `logo_alt` the
  logo is decorative. With `logo_url`, an http or https URL, it is a link
  that opens in a new tab and says so in its name. Without `logo` the rail is
  as it was. The files are copied into the build, so the page loads them
  from the site
  ([#413](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/413)).
- A favicon of the theme's own. A site with no `favicon` option is served the
  manual icon in white on a tile of the accent, at 16 and 32px, so a
  manual's browser tab stands out; it used to be MyST's, which the theme's
  server fetched from mystmd.org. The icon is inlined into the theme's build,
  and a site's `favicon` still wins
  ([#413](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/413)).

### Changed

- The contents rail and "On this page" no longer show the browser's own
  scrollbar. When either is taller than the window, a thin scrollbar in the
  muted colour, at 3:1 or more on the page, appears while the pointer is over
  it or focus is in it, and takes the text colour under the pointer (in
  Firefox it keeps the muted colour there); its space is kept, so nothing
  moves when it appears ([#405](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/405)).
- The footer keeps the manual's own text on the left and gains the theme's
  credit on the right: "A theme by" and QuantEcon's whole logo, from
  QuantEcon's website, small and muted, one link to quantecon.org that opens
  in a new tab. Below 600px the credit goes under the text. The logo is drawn
  into the page, its bars in the brand's own colours in both modes and its
  wordmark in the footer's text colour
  ([#411](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/411)).
- A manual icon replaces the header's placeholder mark. The icon, a bound
  book with a bookmark ribbon, marks the site as a manual and names no one;
  the footer's credit carries QuantEcon's logo. (QuantEcon's bars stood there
  for a while before this release, beside the word "QuantEcon", so the
  header said it twice.) It is drawn into the page on a 24-unit grid in
  2-unit strokes, in the accent, `--qm-accent`, in both modes, 24px square,
  or 20px below 600px wide, and is hidden from assistive technology
  ([#413](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/413)).

### Fixed

- Closing the contents drawer with Escape no longer moves the page. Focus
  goes back to the menu button, which is always in view in the header,
  without scrolling to it
  ([#412](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/412)).
- A formula is shown once. The theme shipped no KaTeX stylesheet, so each
  formula showed twice: typeset, and again as its unstyled copy for screen
  readers. It now takes KaTeX's stylesheet and fonts from the shared package,
  as the lecture and book themes do since
  [#386](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/386), served
  from the site itself
  ([#387](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/387)).
- A code block in the body of a page sat flush under the text before it: the
  frame's own `margin: 0` cancelled the space the body puts between blocks.
  A code block, captioned or not, now stands 1.5rem from the text above and
  below it, a little more than the 1.1rem between other blocks
  ([#407](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/407)).
- The release workflow published `manual-v0.1.0` as a GitHub pre-release: it
  took the hyphen in the `manual-v` prefix for a pre-release part. That
  release's flag was cleared by hand. A release is now a pre-release only when
  its version in `package.json` has a pre-release part, such as `0.2.0-rc.1`
  ([#402](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/402)).
- On a phone, a table wider than the column narrowed its text columns towards
  their longest word, so their cells became tall stacks of single words and
  the table barely scrolled. Below 600px wide a column of text now keeps at
  least 9em, and such a table scrolls in its frame instead; a column of
  numbers, dates, keys or code keeps its own width. From 600px wide, tables
  are laid out as they were
  ([#351](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/351),
  [#410](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/410)).

## [0.1.0] - 2026-12-11

> The first release of the manual theme, for manuals that readers follow step
> by step. It runs on React Router 8 and Vite with `@myst-theme/*` 2.1.1, as
> the lecture and book themes do. A manual is written in stock MyST and needs
> no plugin. It needs **mystmd 1.11.0 or later** for `myst build --html` (the
> theme is tested with mystmd 1.15.0), and **Node 22.22 or later**. In this
> release each formula is shown twice, as MathML and as KaTeX's HTML, and code
> is in one colour; the README's "What the theme does not do" lists these and
> the rest.

### Added

- The manual theme, with the layout and type of the QuantEcon Translation
  Manual and the lecture theme's link blue, `#0072bc`, as its accent. The
  bundle is two self-contained builds, `server/` for `myst start` and
  `renderer/` for `myst build --html`, with every dependency compiled in, so
  there is nothing to install and no lockfile in the zip
  ([#329](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/329)).
- Design tokens (`--qm-*`) for colour, type and layout, in a light and a dark
  mode. A manual is light by default; the `default_color_scheme` site option
  (`light`, `dark` or `system`) sets what a reader sees until they choose
  with the header's toggle, and the reader's choice is kept in their browser
  ([#333](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/333)).
- Atkinson Hyperlegible Next and IBM Plex Mono, self-hosted in Latin and
  Latin Extended, with their OFL licences served at `/fonts/`. Nothing is
  requested from another site; text in other scripts is set in the reader's
  system fonts
  ([#333](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/333)).
- The page shell: a sticky header with the manual's name, search and the
  colour toggle; a contents rail built from the table of contents, which is a
  drawer below 900px and follows the text without scripts; a page header with
  the page's group, title and lede; `#` links on headings; "On this page";
  previous and next links; and a footer, written as the `footer` template
  part ([#334](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/334)).
- Callouts: every MyST admonition kind in the manual's style, a "Rule"
  callout from `:class: rule`, dropdowns, and labels that links land on
  ([#347](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/347)).
- Step lists (`:class: steps`), framed tables that scroll sideways,
  definition lists, code blocks, inline code, `{kbd}`, block quotes and
  epigraphs
  ([#351](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/351)).
- Diagrams: a figure with the class `diagram` whose image is one of the
  manual's SVG files is drawn into the page, sanitised, and coloured in both
  modes by the theme's `d-*` classes. A diagram that cannot be drawn inline is
  shown as an image, with a warning in the build
  ([#354](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/354)).
- "Last updated" under a page's title, from its frontmatter `date`
  ([#356](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/356)).
- Cards and grids in the manual's style, and a `:class: path` grid drawn as
  numbered steps, for a home page's start-here list
  ([#357](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/357)).
- The `noindex` site option: a list of site paths whose pages carry a
  `noindex` robots tag and are left out of `sitemap.xml`, for sections in
  development
  ([#359](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/359)).
- `sitemap.xml` names each page, and `robots.txt` the sitemap, under the base
  URL and in the trailing-slash form, as the lecture and book themes do since
  [#341](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/341). The
  new `site_url` site option gives their origin; without it they name the
  host that rendered them, a placeholder on a static build. The manual uses
  `site_url` for these two files only
  ([#397](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/397)).
- The theme's README: using the theme, its site options, an example of each
  element, its design tokens, and its accessibility
  ([#360](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/360)).

[Unreleased]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/manual-v0.3.0...HEAD
[0.3.0]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/manual-v0.2.2...manual-v0.3.0
[0.2.2]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/manual-v0.2.1...manual-v0.2.2
[0.2.1]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/manual-v0.2.0...manual-v0.2.1
[0.2.0]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/manual-v0.1.0...manual-v0.2.0
[0.1.0]: https://github.com/QuantEcon/quantecon-theme.mystmd/releases/tag/manual-v0.1.0
