# Changelog — QuantEcon book theme

All notable changes to the book theme (`themes/book`, released as
`quantecon-theme-book.zip` on `book-vX.Y.Z` tags) are recorded here, in the
[Keep a Changelog](https://keepachangelog.com/) format. The lecture theme
keeps its own changelog in `themes/lecture/CHANGELOG.md`.

## [Unreleased]

### Added

- The class `dark-light`, for a figure drawn for both modes. In dark mode
  every figure sits on white. On an image, a figure or a code cell, the class
  takes the white away, in the page, in the card that previews the figure and
  in the enlarged view. The
  [dark mode page](https://github.com/QuantEcon/quantecon-theme.mystmd/blob/main/docs/dark-mode.md#images)
  says when to use it. Figures without the class look as they did
  ([#485](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/485)).

### Fixed

- "Skip to the text", the first stop for a reader who uses the keyboard, can
  be seen, and goes there. It opened behind the masthead, and following it
  did nothing
  ([#488](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/488)).
- A printed page has all its references. A list of more than 15 stopped at the
  fifteenth, with a "Show all" button under it
  ([#488](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/488)).
- A page printed from dark mode is black on white, as from light mode. Its text
  was pale grey
  ([#488](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/488)).
- The masthead and the previous and next links stay off paper, and a heading is
  less often left alone at the foot of a page
  ([#488](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/488)).
- A tall equation, such as one with a fraction or a matrix, keeps its top and
  bottom edges. Up to a pixel of them was cut off
  ([#488](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/488)).
- A wide equation, table or code block in a folded note or solution grows into
  the margin, as it does outside one. It was cut off at the fold's edge, its
  number too, and the whole fold scrolled sideways. A name in code or an
  address too long for a phone's line breaks there
  ([#488](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/488)).

## [0.3.0] - 2026-12-22

> A security release, and plotly.js 4, as in the lecture and manual themes.
> It takes plotly.js 2.35's map libraries, and the critical maplibre-gl
> advisory with them, out of the theme. A chart on Mapbox, which plotly.js 4
> no longer draws, shows empty axes, hence the minor version. Code blocks
> are coloured by react-syntax-highlighter 16, with the same highlight.js,
> and sanitize-html 2.19.0 brings seven fixes.

### Changed

- Plotly charts are drawn with plotly.js 4.3.1, as in the lecture and manual
  themes, up from 2.35.3. The theme no longer ships plotly.js 2.35's map
  libraries, maplibre-gl 4.5.2 and mapbox-gl 1.13.4, which write attribution
  HTML into the page unsanitised (Dependabot alert 305,
  GHSA-jrc7-96c5-q579), or the old probe-image-size inlined beside them (the
  code behind alert 334). A chart should look the same or very nearly so; the
  lecture theme's changelog lists what can differ, such as LaTeX in a chart's
  labels showing as raw TeX. The mode bar has no button that sends the chart
  to Plotly's servers, which plotly.js 4 shows by default ("Share chart..."),
  unless the figure asks for one (`showSendToCloud`). The plotly chunk,
  loaded only on a page with a Plotly chart, grows by about 3%. The test book
  gains a stored Plotly chart, and its tests check that it is drawn
  ([#471](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/471), [#472](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/472)).

### Removed

- Charts on Mapbox. plotly.js 4 no longer draws `scattermapbox`,
  `densitymapbox` or `choroplethmapbox`, which plotly.js 2.35 deprecated in
  favour of `scattermap`, `densitymap` and `choroplethmap`; a chart with one
  of them shows empty axes
  ([#472](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/472)).

### Dependencies

- `react-syntax-highlighter` 15.6.6 → 16.1.2, which colours the book's code
  blocks (`app/renderers.tsx`, its light build with highlight.js grammars).
  It brings refractor 5, which that build doesn't load; highlight.js stays
  10.7.3, so the colouring is the same, and no visual snapshot changed
  ([#468](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/468)).
- `sanitize-html` 2.18.2 → 2.19.0
  ([#463](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/463)),
  with the root `overrides` floor now `^2.19.0`
  ([#474](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/474)).
  It reaches the bundle through the Jupyter output renderers. 2.19.0 fixes
  seven advisories; the lecture theme's changelog lists them.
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

## [0.2.1] - 2026-12-21

> A patch release that brings two details of the web edition in line with
> the printed books: an environment's title takes a line of its own over a
> list, display maths or code, so an algorithm's title no longer runs into
> its first step; and a fourth-level heading is bold and upright.

### Changed

- A fourth-level heading (`####`, LaTeX's `\subsubsection`) is bold and
  upright, as the books' PDFs set it. It was italic, which in this theme is
  the style of a label (a theorem's, or an admonition's or aside's title),
  and its number, in IBM Plex Mono, fell back to the 400 italic, the only
  italic of the face the theme loads; the number now takes the 500 upright
  of the h2 and h3 numbers. The heading's size and spacing are unchanged
  (see QuantEcon/book-networks.myst#31;
  [#461](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/461)).

### Fixed

- A theorem environment's label runs on into its body only when the body
  opens with a paragraph, as "Theorem 2.3.1 (Banach). A contraction …" does
  in print. Over anything else, such as a list, display maths or code, the
  label takes a line of its own, with a header's space below it, and an
  algorithm always takes its title on a line of its own, as an algorithm's
  caption does in print. The label floated beside whatever the body opened
  with, so a list's first item ran on from it: an algorithm's first step sat
  on the title's line, its "1." over the end of the title. A dropdown
  environment keeps its summary as before (see
  QuantEcon/book-networks.myst#33;
  [#460](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/460)).

## [0.2.0] - 2026-12-17

> A feature release for a book that offers more than its pages: a PDF menu
> by language, a Cite menu, a card for the printed book, a Code menu, and a
> *Report an error* link. The PDF menu appears when a book has two or more
> PDFs and the Cite menu whenever it has a title; the Code menu, the card and
> the error link appear only when a book sets their site part or option.

### Added

- A PDF menu, by language, for a book with two or more PDFs in `downloads`,
  such as a translation: the cover's *Download PDF* button and the
  masthead's download icon gain a chevron and open a list of them, and below
  600px the contents drawer lists each on its own line. A row shows the PDF's
  language as a short tag, the code in capitals for a language written in
  Latin script (EN, FR) and the language's own name otherwise (中文, 日本語),
  then the download's `title`, marked as in that language, and the file's
  size, read when a menu first opens and left out when the server does not
  give it or the file is on another site. The language is a two-letter code,
  with an optional script or region, at the end of the file's name
  (`economic-networks-zh.pdf` is Chinese, `book-pt-BR.pdf` Brazilian
  Portuguese), and counts only when another of the book's PDFs shares the
  name it leaves (`economic-networks.pdf`), so `book-vol-i.pdf` and
  `book-vol-ii.pdf` name none; a PDF without one is in the book's own
  language. Each row downloads its file under its own name; following one
  closes the menu. With one PDF, every control downloads it straight away,
  as before, and `citation_pdf_url` stays the first PDF. The menu is a
  disclosure, a button and a panel of links, which closes on Escape (the
  focus back on its button), on a press outside or when the focus moves on,
  and is kept inside the screen. A second edition was reachable only from
  the book's own text (see QuantEcon/book-networks.myst#23;
  [#449](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/449)).
- A Cite menu: a *Cite ▾* button on the cover after *Download PDF*, a
  quotation-mark icon in the masthead after the PDF icon, and below 600px
  "Cite this book" in the contents drawer, which opens the panel in place.
  The panel has tabs for APA 7, Chicago (18th ed.) and BibTeX over the
  book's citation, the selected tab underlined in the accent; *Copy* puts the
  selected style on the clipboard as plain text, and a live region says
  "Copied" (without the Clipboard API the citation is selected, with a hint
  to copy it by keyboard); and
  *Download .bib* and *.ris* save files named from the title, made in the
  browser. The citation comes from the project's `title` (with `subtitle`, or
  the part after the colon), `authors`, the year of `date`, `doi` and the
  publisher. Two new site options: `publisher`, the book's publisher, which
  `citation_publisher` now uses too, with `venue.title` as before when it is
  unset; and `citation_bib`, a BibTeX file of the book's own, which the
  BibTeX tab shows and *Download .bib* serves as it is, read when the page is
  rendered. A book without a title has no Cite control. The cover's buttons
  are a little tighter, so the four of them fit on one row at desktop width.
  Readers asked how to cite the book (see QuantEcon/book-networks.myst#23;
  [#451](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/451)).
- The printed book, on the cover: a card under the cover's buttons, labelled
  "The printed book", for a book that is also in print. It shows the site
  part `print_edition` as written, typically the publisher and year in bold
  and the series and DOI, and a list of links at the part's end becomes buy
  buttons, the first filled in ink and the rest outlined, each opening in a
  new tab and saying so to a screen reader ("Buy from Cambridge (opens in a
  new tab)"). Only links to absolute `http(s)` URLs become buttons; any other
  list stays a list. The site option `print_edition_label` changes the label.
  The card is on the raised paper, in light and dark, and its buttons wrap on
  a phone. A book without the part shows no card. Where mystmd makes a link
  to a DOI a citation, the card keeps it a link to the DOI: with the link's
  own words, or, where the words were the DOI itself, `doi:` and the DOI.
  With the card, the cover's strip of facts drops its "Print edition" cell
  (the project's `doi`), which the card carries; the DOI stays in the
  citation meta, and a book without the part keeps the cell (see
  QuantEcon/book-networks.myst#23;
  [#448](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/448)).
- A Code menu, for a book whose code lives outside its website's repository:
  a `code` site part, a markdown list of links, each with a description after
  it, turns the cover's *Source* button into *Code* and the masthead's GitHub
  icon into a `</>` icon, each with a chevron, opening a menu of the part's
  links and then, after a rule, *This website's source*, the project's
  `github`, described by its repository's name. A row shows an icon for the
  link (a notebook for a link whose path names notebooks, on any host;
  GitHub; PyPI; any other site), the link's text as its title and the
  description under it, inline code in the mono face; every link opens in a
  new tab and says so in its name. Below 600px the contents drawer lists the
  same links, the description in each link's name. A link may be in bold or
  italics, and a link to a DOI counts whether or not mystmd has made it a
  citation. An item that does not start with an http(s) link is left out. A
  book without the part keeps *Source* and the GitHub icon as they were. The
  notebooks and the package were reachable only from the book's own text (see
  QuantEcon/book-networks.myst#23;
  [#450](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/450)).
- *Report an error*: with the new site option `report_error_url`, every
  chapter ends with a quiet box before the previous and next links: a flag,
  "Spotted an error on this page? Report it", and under it, smaller, "Opens a
  form with this page already filled in." The contents page ends with the
  same box, and the cover has one line, "Spotted an error? Report it", under
  its About text when it has some. The option is a URL with two
  placeholders, `{url}` (the page's public URL) and `{title}` (the page's
  title; the book's on the cover), each URL-encoded, so one template serves a
  GitHub issue form
  (`…/issues/new?template=erratum.yml&page={url}&title=Error:%20{title}`) or
  any form that takes query parameters. The page's URL has the canonical
  link's shape whichever address the reader arrived at, on `site_url`'s
  origin, or without it on the browser's, filled in once the page has
  loaded. "Report it" opens the form in a new tab, and its accessible name
  says so; neither the box nor the line prints. A book without the option
  shows no link. Readers had no quick way to report an error from the page
  they found it on (see QuantEcon/book-networks.myst#23;
  [#447](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/447)).

## [0.1.2] - 2026-12-15

> A small release: *Download PDF* and *Source* are in the masthead on every
> page, not only on the cover, and an image outside a figure sits on white in
> dark mode and in the text column, with a paragraph's space below it.

### Added

- *Download PDF* and *Source* on every page, not only on the cover: two icons
  in the masthead, a download arrow and the GitHub mark, before the
  light/dark toggle, at its size and in its colours, each with a tooltip and
  an accessible name ("Download PDF"; "Source (opens in a new tab)"). The PDF
  downloads under its own file name, as the cover's button does; Source opens
  the book's repository in a new tab. Below 600px the icons give way to
  "Download PDF" and "Source" links in the contents drawer, under its
  Contents link, so a phone's masthead stays uncluttered. A book with no PDF
  in `downloads`, or no `github`, shows nothing for it. The cover keeps its
  buttons, and its Source button now opens a new tab too, with the same
  hidden "(opens in a new tab)", as every link off the site does. Readers
  deep in a chapter had no way to reach either, as the old book theme's menu
  at the top of every page had given them (see
  QuantEcon/book-networks.myst#20;
  [#440](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/440)).

### Fixed

- In dark mode every image in the content sits on white, not only a figure's:
  a bare markdown image, an `{image}` directive and a notebook's plot output
  take the figure ground too, in the article and in a cross-reference's hover
  card. Outside a figure, an image drawn black on a transparent ground, such
  as a tikzcd diagram or a plot saved with `transparent=True`, all but
  vanished on the dark paper. The theme's own images, the masthead logo, the
  cover art and the colophon's QuantEcon logo, keep their own ground
  ([#439](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/439)).
- A standalone image, an `{image}` directive or a markdown image alone in its
  paragraph, sits in the text column under the paragraph before it, centred,
  with a paragraph's space below it, and a wide one is scaled to the column.
  Since figures could be enlarged (0.1.0), the wrapper that holds the
  magnifier, which has no box of its own, kept the image from the grid's rule
  for its blocks, so it took the next free column beside the paragraph before
  it: the gap by the margin from 1080px, the room past the text below that.
  An image with a `col-page`, `col-screen` or `col-margin` class goes where a
  block with that class goes
  ([#439](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/439)).

## [0.1.1] - 2026-12-15

> A small release: a book with no `favicon` of its own builds without
> reaching mystmd.org, and shows QuantEcon's icon, and the colophon credits
> MyST as well as QuantEcon.

### Added

- The colophon credits MyST as well as QuantEcon: "A theme by QuantEcon ·
  Made with MyST", the second a plain text link, in the credit's muted
  colour and size, to the MyST project's page for that credit
  (https://mystmd.org/made-with-myst), opening in a new tab, after a middot
  in the faint grey. The credits now go under the book's text below 720px,
  not 600px, so the text keeps the colophon's width where the two would have
  shared it; below 600px MyST's goes on a line of its own under QuantEcon's.
  The link comes from the shared package
  (`packages/common/components/MadeWithMyst.tsx`), for the other themes'
  footers too.

### Fixed

- A book that sets no `favicon` gets QuantEcon's icon, the lecture theme's,
  built into the theme as the lecture and manual themes' defaults are. With
  no default, the theme fetched mystmd.org's icon while `myst build --html`
  ran, so the tab showed mystmd's icon, and a static build failed outright
  whenever mystmd.org could not be reached ("Invalid response for resource
  route …/favicon.ico: 404"). The `favicon` option still wins.

## [0.1.0] - 2026-12-14

> The first release of the book theme, for QuantEcon's books in the
> Manuscript direction. It runs on React Router 8 and Vite with
> `@myst-theme/*` 2.1.1, as the lecture theme does. A book needs **mystmd
> 1.11.0 or later** (QuantEcon/mystmd from `qe-v11`) for `myst build --html`,
> and **Node 22.22 or later**.

### Added

- The book theme in the Manuscript direction: Newsreader and IBM Plex Mono,
  self-hosted; warm paper in light and dark; the cover, contents, chapter and
  code page types; a Part › Chapter › Section breadcrumb over a contents
  drawer; a right gutter for margin notes; understated theorem environments.
- Proof headers take the kind's numbering template ("Fact 2.2.1"), as
  QuantEcon/myst-theme `qe-v1` does (see QuantEcon/mystmd#149).
- Fancy ordered lists ((a), (i), iv.) rendered natively, so a book needs no
  fancy-lists plugin.
- `default_color_scheme` (`light` by default), replacing the converted
  editions' `light_default.py` rewrite of the built pages.
- `citation_*` meta for Google Scholar and reference managers.
- Copied maths pastes once, as its TeX, with the lecture theme's copy handler
  from `packages/common`: inline maths as `$…$`, display maths as `$$…$$`
  ([#247](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/247),
  [#364](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/364)).
- The cover's drawn book takes the project's `thumbnail` as its cover art.
- PR previews build *Economic Networks* with the book theme, at
  `pr-preview/pr-<n>/book/` beside the lecture preview
  ([#271](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/271)).
- Chapters written as notebooks: their stored outputs render, and a
  `{figure}` can embed one. Live compute is off
  ([#271](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/271)).
- Full-page pixel snapshots of the cover, contents, chapter and code
  chapter, light and dark, with `chromium-linux` baselines. On CI a page may
  differ by at most 100 pixels, so a change to the layout, a surface or a
  colour token fails the `book` job. `/update-snapshots` on a pull request
  refreshes them with the lecture theme's; on a branch that predates them it
  refreshes the lecture theme's alone, and says so
  ([#332](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/332)).
- Admonitions of every kind in the environments' language: an italic label
  and a hairline rule in the kind's hue, no fill or icon, in five colour
  families. Collapsible admonitions and `{dropdown}` fold with the
  environments' ▸ / ▾. A new `--qb-c-danger` token, AA in light and dark,
  colours danger and error; a generic `{admonition}`, which has no kind,
  takes the proofs' grey rather than note-blue ([#327](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/327)).
- Citations in every form set upright in the text colour with a dotted
  hairline, and the references as author–year entries with a hanging indent
  ([#327](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/327)).
- Hover cards for citations, footnotes and cross-references to equations,
  figures, tables, environments and sections, on the paper with a hairline
  border ([#327](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/327)).
- The search dialog in the Manuscript style ([#327](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/327)).
- Behavioural tests for each of these on the fixture book, which gains a
  bibliography, admonitions, a labelled equation, figure and table, and an
  aside ([#327](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/327)).
- Two house defaults for QuantEcon's books, from the first read-through of
  a book against its PDF: figure and table captions are centred, and the
  `epigraph` directive is set as a narrow italic block flush right with its
  attribution beneath and a hairline between the two, as in LaTeX's
  epigraph package; `:class: no-rule` leaves the hairline out
  ([#330](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/330)).
- A figure can be enlarged: a click on its image, or on a magnifier in its
  corner, opens it over the whole window with its caption. A vector image is
  scaled to fit the window, a bitmap shown at up to its own pixel size.
  Escape, the close button or a click closes it
  ([#424](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/424)).

### Changed

- The bundle is two self-contained builds, `server/` for `myst start` and
  `renderer/` for `myst build --html`, with every dependency compiled in, so
  there is nothing to install and no lockfile in the zip.
- The reader's colour choice is kept in `localStorage` on every kind of site;
  the theme cookie and its `/api/theme` route are gone, as upstream's are.
- A block that scrolls sideways (display maths, a code card, a table, a
  notebook output; in the text, a margin note, a card or a hover card) shows
  a thin bar in the book's own greys in place of the browser's default: a
  6px rounded thumb in a pale grey that clears 3:1 on every surface
  (`--qb-scroll-thumb`) on a clear track, the muted grey under the pointer
  and when the reader asks for more contrast. Chromium and Safari on the
  desktop draw it whenever the block overflows, as the cue that the line
  goes on; Firefox draws its own thin bar in the same colours. A wide
  table's bar sits right under it, and printed pages have none. A table
  that ends an admonition, an environment, a solution or a margin note no
  longer leaves a paragraph's space below it, as a paragraph there doesn't
  ([#427](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/427)).
- The colophon's right-hand label, "QuantEcon Book Theme" in small
  monospace, is the manual theme's credit: "A theme by" and QuantEcon's
  logo, small and muted, one link to [quantecon.org](https://quantecon.org)
  that opens in a new tab. The colophon is laid out as the manual's footer
  is: the book's text on the left, its paragraphs in one column, and the
  credit on the right with its words on the text's first line; below 600px
  the credit goes under the text, at its left edge. The logo is drawn inline
  from the shared package (`packages/common/logo.ts`), which the manual
  theme's credit now uses too
  ([#425](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/425)).
- The release workflow (`release-book.yml`) runs in two jobs, as the lecture
  theme's does. `build`, with a read-only token, installs, tests, builds and
  zips the theme, and uploads the zip and the release notes; `publish`, the
  only job that can write, downloads them and creates the release, with
  `actions/download-artifact` and `softprops/action-gh-release` pinned to a
  commit SHA. Before anything is published, the release now also fails if the
  tagged commit is not on `main`, or if the version's changelog heading has no
  date. A tag runs the workflow of the commit it names, so
  all of this applies to tags on commits that include this change; a tag on an
  older commit runs the old workflow (CONTRIBUTING.md, "What the `main` check
  covers")
  ([#369](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/369))
  ([#383](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/383)).
- A book version with a pre-release part, such as `0.2.0-rc.1` (the tag
  `book-v0.2.0-rc.1`), is published as a GitHub pre-release, and every other
  version as a full release; no book release is marked latest. The release
  workflow reads the pre-release part from `package.json`'s version, since
  every `book-v` tag has a hyphen. On mystmd before 1.11.0 a static build now
  says to upgrade mystmd, rather than to pin a lecture theme release
  ([#398](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/398))
  ([#402](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/402)).
- The server loaders use Node's built-in `fetch`, and `node-fetch` 2 is no
  longer a dependency, so builds and `myst start` no longer print Node's
  DEP0169 `url.parse()` warning. Node's `fetch` refuses some URLs node-fetch
  requested (one carrying credentials, a blocked port such as 6000), so a
  failed fetch of the site configuration, the favicon or the stylesheet is
  now logged with its reason, credentials removed
  ([#290](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/290))
  ([#342](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/342)).
- Type-checked with TypeScript 7 instead of 5.9. `tsconfig.json` no longer sets
  `baseUrl`, which TypeScript 7 removes; the `~/` imports resolve as before
  ([#280](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/280))
  ([#344](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/344)).
- The self-hosted KaTeX stylesheet and its fonts come from the shared package,
  `packages/common/katex.ts`, as they do for the lecture theme, and the theme
  no longer declares `katex` itself. Nothing changes for a book: the built
  `server/` and `renderer/` are byte for byte the same
  ([#372](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/372))
  ([#386](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/386)).
- The reader's colour-scheme choice stays under `myst:theme`, as `light` or
  `dark`, the key upstream's toggle reads and writes, so a choice made on a
  lecture site on the same origin is the reader's choice in the book too, and
  wins over its default. The book stores only what the reader picks with the
  toggle, never a scheme the operating system picks. Upstream's code, which
  the lecture theme runs while it sets no default, does store the operating
  system's switches there, so a reader may arrive with one of those: the
  accepted cost of sharing the key. See `docs/dark-mode.md`
  ([#373](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/373))
  ([#389](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/389)).
- A colour-scheme choice made in another tab, with the book's toggle or
  upstream's, applies at once to the pages open in the others. A page whose
  inline colour-scheme script did not run, blocked by a content security
  policy, say, takes its scheme when it hydrates, rather than staying in the
  light styles whatever the reader chose and the site default
  ([#373](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/373))
  ([#389](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/389)).
- Exercises and solutions no longer share their rule with admonitions; they
  look as before ([#327](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/327)).
- Footnote marks are small mono numerals without brackets. The footnotes,
  now headed "Notes", and the references are set smaller in the muted
  colour, each under a mono kicker in the same colour. A note's ↩ runs on
  after its text and is always shown, rather than in a column of its own
  until hover
  ([#327](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/327)).
- Margin notes open with a clay ▸ and show their hairline in the gutter;
  below 1080px they sit in the column as a filled box with a clay rule ([#327](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/327)).
- The masthead's search is the field the Manuscript design draws: a
  magnifier, the word "Search" and the shortcut that opens the dialog, ⌘K on
  a Mac and Ctrl K elsewhere. The design's `/` key is not bound: a
  single-key shortcut would need a way to turn it off (WCAG 2.1.4). Below
  980px the field falls back to the masthead icon, and a long breadcrumb now
  ends in an ellipsis instead of running over the field ([#328](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/328)).
- The contents page is the page with the slug `contents`, and nothing else
  makes one: a page's `site: { layout: contents }` no longer has any effect,
  and `layout` is gone from the template's options. The navigation finds the
  contents page by its slug, so the page and the navigation now always agree
  (QuantEcon/workspace-themes#48;
  [#337](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/337)).
- Below 1080px the text keeps the measure, as on a wide screen, and the rest
  of the reading area is room for wide blocks. It filled the reading area:
  about 105 characters a line at a 1000px window, against about 80
  ([#421](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/421)).
- The contents page is reached from the drawer's first link, **Contents**,
  not from an icon at the masthead's right, which looked like the burger at
  its left and led to the same list. The masthead ends with search and the
  theme toggle
  ([#422](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/422)).
- Solutions fold closed under their exercise, behind their "Solution to
  Exercise N" label and a ▸ / ▾, so the reader opens the
  answer when ready. A folded exercise takes the same style
  ([#423](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/423)).

### Fixed

- **Text a reader reads is in `muted`, not `faint`**, which is under WCAG AA
  for normal-size text (3.24:1 on the paper, 3.40:1 in dark mode): the
  breadcrumb menus' headings and part numbers, the drawer's part headings
  and numbers, the previous and next labels, the colophon, the cover's
  fact labels, and an ordered list's numbers. `faint` stays on decoration
  (the breadcrumb separators and caret, bullets, the disclosure arrow, the
  drawn cover's mark) and on the chapter opener's large numeral, which
  passes AA as large text. The owner's decision of 2026-12-11 on
  QuantEcon/workspace-themes#48
  ([#399](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/399)).
- Every page has one icon link, under the book's base URL: the root route no
  longer declares a root-absolute `/favicon.ico`, which on a book served under
  a sub-path sat beside the base-aware link and 404ed. Root error pages render
  in the shared document rather than upstream's. When the book's
  configuration has loaded and an error still reaches the root (the cover
  failing to load, say), their icon and `/myst-theme.css` links carry the base
  URL too, and an edition's `lang` and `dir` apply to them, with upstream's
  English error text marked as English. When the content server cannot be
  reached there is no configuration: the icon link stays root-absolute, and
  `/myst-theme.css`, which is built from the configuration, is left out
  ([#235](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/235),
  [#367](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/367)).
- An invalid `default_color_scheme`, such as `ligth`, gives the documented
  default, light, and a warning on the `myst start` or `myst build --html`
  output and in the browser's console. It used to become `system` without a
  word, so a typo for light opened dark on a dark system
  ([#373](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/373))
  ([#389](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/389)).
- `sitemap.xml` and `robots.txt` name the book by its `site_url` and base
  path, as the canonical link does, and list each page in the trailing-slash
  form, so every entry is its page's canonical href. They named the host that
  rendered them, without the base path
  ([#248](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/248))
  ([#341](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/341)).
- Under a base URL, as on the previews, the theme's links to the book's
  pages carry the base once. They carried it twice
  (`/base/base/ch-one`), so the links in the masthead, the breadcrumb's
  menus, the drawer, the contents, the cover and previous / next led to
  missing pages
  ([#375](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/375)).
- Every kind of code token takes a Manuscript colour. The book coloured 13
  kinds; the rest (parameters, decorators and prompts, interpolations,
  variables, regular expressions, YAML bullets, links, tags in comments and
  others) fell through to upstream's XCode and VS 2015 palettes, as did the
  dark code ground
  ([#343](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/343)).
  - Every token now passes WCAG AA on the code ground and on an emphasised
    line, in light and dark. Code has its own colours for this
    (`--qb-code-*`). In light, strings, function and class names,
    decorators and literals are a shade darker than their prose hues.
    Comments move from `faint` to `muted` in both schemes, a shade darker
    still in light.
  - Line numbers are quiet, as comments are, where upstream drew them gray
    and blue. An emphasised line no longer also lays a faint band across the
    top of the page.
- The bundle ships Thebe's assets with their licence notices, and loads
  Thebe's stylesheet, as the lecture theme does (`npm run build:thebe`). A
  stored output that carries HTML, such as a pandas table, is drawn in
  JupyterLab's styles, legible in light and dark; it was left empty. No page
  asks for a missing `thebe-core.min.js` any more, and the build fails if
  Thebe's bundles or their notices are missing. The cost: about 3.8 MB of
  assets in each of the bundle's two builds, and `thebe-core.min.js`
  (1.31 MB) fetched once by every article page, with outputs or without.
  Without JavaScript such an output still reads "Loading..."
  ([#376](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/376)).
- The cover's About text takes a chapter's width on a wide screen, about 80
  characters a line, with the margin column beside it for notes. From
  1080px the margin column came out of the measure, so the text ran at about
  half a chapter's width
  ([#419](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/419)).
- Display maths, code cards and tables wider than the text grow into the
  room beside it, as far as the page's right edge, and scroll only past
  that: from 1080px the margin column, below it what the reading area has
  past the measure. One that fits keeps the text's width. In a margin note,
  a `col-page` or `col-margin` block or a grid's cell there is no room, and
  a wide block scrolls in its own box. On *Economic Networks* 32 display
  equations scrolled at 1360px, and none do
  ([#421](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/421)).

[Unreleased]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/book-v0.3.0...HEAD
[0.3.0]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/book-v0.2.1...book-v0.3.0
[0.2.1]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/book-v0.2.0...book-v0.2.1
[0.2.0]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/book-v0.1.2...book-v0.2.0
[0.1.2]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/book-v0.1.1...book-v0.1.2
[0.1.1]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/book-v0.1.0...book-v0.1.1
[0.1.0]: https://github.com/QuantEcon/quantecon-theme.mystmd/releases/tag/book-v0.1.0
