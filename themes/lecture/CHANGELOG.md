# Changelog

All notable changes to `@quantecon/lecture-theme` (the QuantEcon MyST theme) are
documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

> **Release flow.** This theme is developed in
> [`QuantEcon/quantecon-theme.mystmd`](https://github.com/QuantEcon/quantecon-theme.mystmd)
> (renamed from `quantecon-theme-src` on 2026-06-11; old links redirect). Each release
> is a `vX.Y.Z` git tag: pushing the tag triggers `release.yml`, which builds the theme
> and publishes a GitHub Release with `quantecon-theme.zip` attached, using that
> version's section of this file as the release notes (see
> [`CONTRIBUTING.md`](./CONTRIBUTING.md)). Releases ≤ 2.0.0 predate the pipeline and
> were deploy commits (`🚀 vX.Y.Z from <sha>`) to the legacy build repo
> [`QuantEcon/quantecon-theme`](https://github.com/QuantEcon/quantecon-theme), now
> **archived** — consumers point at pinned release URLs (see Phase 0 in
> [`PLAN.md`](./PLAN.md)).

## [Unreleased]

### Added

- **The "On this page" outline is on the toolbar where the margin column does
  not show.** Below 1280px the outline was not to be found. A button after the
  QuantEcon logo now opens the same list as a menu, with the section being read
  marked; choosing an entry goes to it. It is labelled "On this page" from
  768px and an icon below that, as on phones. From 1280px the panel is in the
  margin as before and there is no button; nor is there one on a page with no
  sections. The menu is keyboard-operable, mirrored in right-to-left editions
  and left out of print. Below 390px the toolbar's icons sit 8px apart rather
  than 12px, to make room
  ([#476](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/476),
  [#477](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/477)).
- **The class `dark-light`, for a figure drawn for both modes.** In dark mode
  every figure sits on white. On an image, a figure or a code cell, the class
  takes the white away, in the page and in the card that previews the figure.
  The [dark mode page](https://github.com/QuantEcon/quantecon-theme.mystmd/blob/main/docs/dark-mode.md#images)
  says when to use it
  ([#485](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/485)).

### Changed

- **Figures in dark mode have 2px corners.** The rule for the white behind
  them is now one the three themes share. Light mode does not change
  ([#485](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/485)).

### Fixed

- **A printed lecture has all its references.** A list of more than 15 stopped
  at the fifteenth, with a "Show all" button under it, in the browser's print
  and in "Download PDF" alike
  ([#488](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/488)).

## [4.0.0-rc.2] - 2026-12-22

> **A second release candidate for 4.0.0.** Like rc.1 it is published as a
> GitHub pre-release, never marked latest, so a site can pin its URL to test
> it while `/releases/latest` stays v3.2.1. The `site.template` examples in
> the READMEs still name v3.2.1 until 4.0.0.
>
> It draws Plotly charts with plotly.js 4.3.1, which takes plotly.js 2.35's
> map libraries, and the critical maplibre-gl advisory (alert 305) with
> them, out of the theme, and brings sanitize-html 2.19.0's seven fixes. A
> site testing rc.1 should move to rc.2.

### Changed
- Plotly charts are drawn with plotly.js 4.3.1, the manual theme's, up from
  2.35.3. The theme no longer ships plotly.js 2.35's map libraries,
  maplibre-gl 4.5.2 and mapbox-gl 1.13.4, which write attribution HTML into
  the page unsanitised (Dependabot alert 305, GHSA-jrc7-96c5-q579), or the
  old probe-image-size inlined beside them (the code behind alert 334). The
  shared renderer draws a chart with jupyterlab-plotly 5.24.1, the last on
  npm, which asks for plotly.js 2.35; a root `overrides` entry gives it 4.3.1
  instead. A chart should look the same or very nearly so. What can differ:
  LaTeX in a chart's title, axes or legend shows as raw TeX, since plotly.js 4
  typesets only with MathJax 3 or 4 and the only MathJax the theme can load is
  thebe-core's 2.7.5; a geographic chart (`scattergeo`, `choropleth`) draws
  United Nations geodata from `cdn.plot.ly/un/` and zooms to its data by
  default; a Mapbox trace, which plotly.js 4 no longer draws, shows empty
  axes; a hover label's text colour is picked by contrast and can flip; the
  mode bar's buttons can be reached with Tab; and "Download plot" names the
  file after the chart's title. The mode bar has no button that sends the
  chart to Plotly's servers, which plotly.js 4 shows by default ("Share
  chart..."), unless the figure asks for one (`showSendToCloud`). The plotly
  chunk, loaded only on a page with a Plotly chart, grows by about 3%. CI
  checks that a stored Plotly chart is drawn, and that the build carries one
  plotly.js, 4.3.1, and no maplibre-gl 4 or mapbox-gl
  ([#471](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/471), [#472](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/472)).

### Dependencies
- `sanitize-html` 2.18.2 → 2.19.0, which a Dependabot group update brought in
  without an entry here
  ([#463](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/463)).
  The root `overrides` floor is now `^2.19.0` too, so a later lockfile cannot
  fall back below it
  ([#474](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/474)).
  It reaches the bundle through the Jupyter output renderers. 2.19.0 fixes
  seven advisories, listed in sanitize-html's own changelog:
  GHSA-w6cg-jj4j-v96r, GHSA-6378-xpwf-68gg, GHSA-4m5f-qw5x-r9c8,
  GHSA-8mgp-5mfc-m69w, GHSA-c66r-83j7-mw2j, GHSA-2pw5-vc84-pwrf and
  GHSA-cf69-6xgm-vvhf.
- `nanoid` 4.0.2 → 5.1.16, by a root `overrides` entry for `nanoid@^4.0.0`:
  `@myst-theme/jupyter` and `myst-to-react` ask for 4.x but never import it,
  and the 4.x line has no fix. The copies under `myst-common` (5.1.16) and
  `myst-directives` (5.1.11) merge into it, and `docx`'s 3.3.12 → 3.3.20. It
  reaches the bundle through `myst-common` and through the MyST demo's parser
  (`myst-directives`), which loads only on a page with a `{myst}` demo; the
  build now carries one copy of nanoid 5 (5.1.16) where it carried two (5.1.16
  and 5.1.11), and nothing else in it changes. Every call passes the default
  size or a fixed one, so the sizes the advisories need never arise.
  Advisories: GHSA-xwg4-73v4-xw9w, GHSA-2v37-7h3g-55p8 and GHSA-28wg-ghj8-5hjv
  (high), GHSA-mwcw-c2x4-8c55 (medium)
  ([#473](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/473)).
- `postcss-selector-parser` 6.0.10 and 6.1.2 → 6.1.6, one copy where there
  were three. `@tailwindcss/typography` 0.5.20, the latest, pins 6.0.10
  exactly, so a root `overrides` entry under it lifts that copy; the 6.1.2
  copies under `tailwindcss` and `postcss-nested` move within their ranges.
  6.1.6 no longer needs `cssesc`, which leaves the tree. Build time only
  (Tailwind and its typography plugin): the built CSS is byte for byte the
  same. Advisories: GHSA-rj75-hqrm-r3gf (medium), GHSA-w9m9-85wc-3x92 (low)
  ([#473](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/473)).

## [4.0.0-rc.1] - 2026-12-15

> **A release candidate for 4.0.0.** It is published as a GitHub pre-release,
> never marked latest, so a site can pin its URL to test it while
> `/releases/latest` stays v3.2.1. The `site.template` examples in the READMEs
> still name v3.2.1 until 4.0.0.
>
> Headline: the theme runs on React Router 8 and Vite with `@myst-theme/*` 2.1.1,
> off Remix v1 at last. Consumers need **mystmd 1.11.0 or later** (QuantEcon/mystmd
> from `qe-v11`) for `myst build --html`, and **Node 22.22 or later**.

### Added
- Each page's head names its neighbours in the series, as the Sphinx lecture
  builds' heads do: `<link rel="prev">` and `<link rel="next">`, titled with the
  neighbour's title and, when the toc numbers it, its number ("3.
  Cross-References and Citations"). The home page, first in the series, has
  only a `next` (the first lecture), and the last page only a `prev`. The first
  lecture's `prev` is titled with the project's title rather than the home
  page's own, as upstream names the index in the project's headings; the Sphinx
  builds use the page's title there. Hrefs are root-relative, under the base
  URL and in the trailing-slash form a static build serves, so they load
  without a redirect, whether or not `site_url` is set. There is no visible
  previous / next control, as on the Sphinx sites
  ([#293](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/293))
  ([#340](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/340)).
- **A `default_color_scheme` site option**: `light`, `dark` or `system`, the
  scheme a page opens in until the reader chooses one with the toggle. A
  reader's stored choice still wins, and the toggle still works. Unset, the
  theme follows the operating system exactly as before. The book theme reads
  the same option under the same name
  ([#268](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/268),
  [#363](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/363)).
- **Images in the content sit on white in dark mode**: figures, `{image}` and
  markdown images, and plot outputs. They are drawn for a white page, and one
  with a transparent background, such as a TikZ drawing, a commutative
  diagram or a plot saved with `transparent=True`, lost its black lines and
  labels on the dark ground. The theme's own images, the "On this page" logo
  and the footer's licence badge, are left as they are
  ([#268](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/268),
  [#363](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/363)).
- **`:class: algorithm-continuous` numbers a `{prf:algorithm}`'s lines 1…N
  across its nested numbered lists**, as algorithm2e typesets pseudocode, so a
  loop body continues the count instead of restarting at 1 and prose can cite
  "line 7". Only numbered items are lines: a bulleted remark keeps its bullet
  and takes no number, a numbered list inside a note, admonition or dropdown
  within a step keeps its own numbering and is not counted, and a list's own
  start number is not read. Nested steps keep their indentation, the numbers are
  decimal whatever list style the project sets, and they sit where the list's
  own numbers would, in right-to-left editions too. The class works in any case
  and in a dropdown. Opt-in: an algorithm without the class renders as before.
  HTML only; a PDF, LaTeX or Typst export numbers the lists as it always has.
  Documented in `docs/typography.md`
  ([#119](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/119),
  [#366](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/366)).
- **Copied maths pastes once, as its TeX.** KaTeX renders each expression
  twice, as MathML for screen readers and as HTML for the eye, and the
  browser's own copy took both, so every expression in a copied sentence
  pasted twice, split across lines. The theme's copy handler puts each one on
  the clipboard once: inline maths as `$…$`, a lone number such as `$500$`
  included, and display maths as `$$…$$` on a line of its own. A selection that
  starts or ends inside an expression takes the whole of it, and one that only
  touches an expression leaves it out. Paragraph breaks are kept, table cells
  are separated by tabs, code keeps its white space, and equation and line
  numbers are left out. The rich-text copy carries the same TeX, set left to
  right, in the selected markup (emphasis, links, code, lists and tables)
  inside the block it came from, without the page's classes and with links
  made absolute. Macros are copied as written, not expanded. A selection with
  no maths in it, and a copy from a form field or an editable region, is left
  to the browser. The book theme installs the same handler. Find-in-page still
  cannot match a phrase that runs across an expression
  ([#247](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/247),
  [#364](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/364)).
- **Each "On this page" entry has a "Copy link to section" button**, the
  clipboard icon the Sphinx lecture sites show in that panel. It copies the
  page's address with the entry's `#anchor`, at every level from h2 to h4,
  without the page's query string, as the Sphinx icon does.
  Unlike the Sphinx icon it is a real button: it appears when its entry is
  hovered and when it has keyboard focus, it shows a tick after a copy and a
  cross when the browser refuses one, and a polite live region announces
  both. Copying does not scroll the page, change the address or move the
  marked entry, and the button takes no room in the outline: no entry moves
  or rewraps. Like the outline, it appears only from 1280px, and it needs a
  pointer that can hover or the keyboard: how it should show on a touch-only
  screen that wide is an open question
  ([#215](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/215),
  [#365](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/365)).
- A `persistent_sidebar` site option keeps the contents drawer open from page
  to page on wide viewports, as the book theme's option of that name does. The
  drawer remembers in `localStorage` (`quantecon:sidebar`) whether the reader
  left it open. From 1314px wide, where the open drawer covers none of the
  reading column, it reopens on the next page without sliding in, and a click
  or text selection in the article no longer closes it; the toggle and Escape
  do, and opening search still does. Narrower viewports, and sites without the
  option, keep the light-dismissed drawer. The stored value is `"open"` or
  `"closed"`, kept per origin rather than per site: every site on one origin
  that sets the option, such as project sites under one GitHub Pages host,
  shares it, and renaming the key would lose readers' saved choices. The option
  is site-wide only: a page that sets it in its front matter is ignored, with a
  warning from `myst start` and `myst build --html`
  ([#214](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/214))
  ([#358](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/358)).
- The visual tests check the contents drawer's entries, their text, links and
  levels in order, against the toc of the flat main fixture
  (`sidebar-toc-entries`) and of the no-thebe fixture, whose group title,
  second level and numbered titles are the shape of a lecture repo's drawer
  (`sidebar-toc-entries-numbered`). A page added to the main toc is one more
  row in the `sidebar-open` snapshot, well inside its 1% diff budget, which is
  how those baselines once went stale without failing. The test fails when a
  fixture's toc gains or loses a page, but adding the page's title to the test
  clears it whether or not the `sidebar-open` baselines are refreshed with
  `/update-snapshots`, so they can still go stale until a tighter budget or a
  refresh bot that reports the diff lands
  ([#113](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/113))
  ([#348](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/348)).
- A "Download PDF" control prints the current page, which the browser's print
  dialog saves as a PDF: the Sphinx lecture sites' page PDF, by the same
  mechanism and under the same label. It sits beside Downloads on the toolbar
  and in the "More actions" menu below `md`, on every page, whether or not the
  project declares downloads; without JavaScript, which it needs to open the
  dialog, it is hidden. The print styles now leave out the toolbar, the
  contents drawer, the "On this page" outline, the back-to-top link and any open
  menu or tooltip; the toolbar, being fixed, printed over the top of every page.
  Code and text outputs wrap on paper instead of losing long lines off the
  edge, and a page prints in the light scheme whatever the reader's, as the
  Sphinx sites do
  ([#296](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/296),
  [#361](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/361)).

### Changed
- The footer's "A theme by QuantEcon" is the manual and book themes'
  credit: "A theme by" and QuantEcon's logo, one link to
  [quantecon.org](https://quantecon.org) that opens in a new tab. It is the
  footer's last line on every site, below the default licence notice or a
  site's own `site.parts.footer`, which now replaces the licence notice only;
  a footer part leaves out any credit line of its own. The words and wordmark
  take the footer's text colour, faded with it, and in a right-to-left edition
  the fixed English keeps its order. MyST's credit follows on the same line,
  as in the manual and book themes: "· Made with MyST", a plain text link in
  the footer's text colour to the MyST project's page for that credit
  (https://mystmd.org/made-with-myst), opening in a new tab; below 600px it
  goes on a line of its own. Docs: `docs/layout.md` and `docs/migrating.md`
  ([#426](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/426)).
- **The code palette moves to `packages/common/styles/code-palette.css`**, out
  of `styles/quantecon.css`, so that any QuantEcon theme can import it. The
  lecture theme imports it straight after `quantecon.css`; its pages render as
  before ([#330](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/330)).
- **The theme moves from Remix 1.17 to React Router 8 and Vite 8, and from
  `@myst-theme/*` 1.3.0 to 2.1.1**, following upstream's book theme
  ([#28](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/28))
  ([#283](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/283)). The pin
  existed because `@myst-theme` 1.x required Remix v1 and Remix 1.19+ reloads in a
  loop under the mystmd CLI (jupyter-book/myst-theme#184); React Router 8 loads
  each page's document once, under `myst start` and on a static build, with or
  without a base URL. What consumers see:
  - **mystmd 1.11.0 or later for static builds.** The bundle ships a renderer
    that `myst build --html` runs through the template's new `build.render`
    command (mystmd 1.11.0 added it), instead of the CLI scraping a running theme
    server. An older mystmd falls back to that scraping, which this theme
    refuses with a message naming the mystmd it needs; `myst start` itself is
    unaffected. Pin v3.2.1, the last release for an older mystmd, until it is upgraded.
  - **Node 22.22 or later** (`engines.node`), React Router 8's own floor.
  - **A new bundle layout**: `server/` (run by `myst start`) and `renderer/`
    (run by `myst build --html`), each a self-contained Vite build with every
    dependency compiled in, so there is no `npm install` of the theme any more,
    and no lockfile in the zip. Static sites put bundled assets under `_assets/`
    and a page's own files (images, downloads) under `_public/`, instead of
    `build/`. The renderer empties its output directory first, so it refuses a
    `BUILD_DIRECTORY` that is the filesystem root, the home or current
    directory, one of their ancestors, or its own bundle; `myst build --html`
    always passes `_build/html`, so this only matters when it is run by hand.
  - **The light/dark choice is remembered in `localStorage` on every site**,
    as upstream 2.x does; the `/api/theme` cookie endpoint `myst start` used is
    gone.
  - **`#cell-id=<id>` links** scroll to the notebook cell, as upstream 2.x
    supports.
  - **Upstream 2.x styling**: theorem / proof blocks gain a purple left border
    and title, headings take `@myst-theme`'s gray-900 (`#111827`) instead of
    stone-900 (`#1c1917`), and a few neutral and dark-mode tones (list
    markers, blockquote text, admonition borders and icons, the executable
    cell's border in dark mode) move to `@myst-theme/styles` 2.x's colour
    tokens. Apart from the theorem block, each change is at most 16/255 per
    colour channel in light mode.
- A pandas DataFrame output narrower than its output box is centred in that
  box instead of sitting flush left, as other HTML table outputs already were
  and as the Sphinx lecture sites centre tables. The box keeps JupyterLab's
  20px right padding, so the table sits about 10px left of the content
  column's centre. A table that sets its own margins keeps them, one wider
  than its box still scrolls inside it, and text outputs stay left-aligned
  ([#294](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/294))
  ([#350](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/350)).
- Dependabot proposes major updates to `@myst-theme/*`, `myst-to-react`,
  `react`, `react-dom` and their type packages again. The hold on them
  ([#279](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/279)) was
  there until the move to React Router 8 landed; the holds on `tailwindcss`
  and `katex` stay
  ([#283](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/283)).
- The visual tests' `serve.sh` serves a gitignored working copy of its
  fixture, one per fixture and port (`tests/visual/.serve-<fixture>-<port>/`),
  instead of writing `myst.yml` into the fixture itself. Two instances on the
  same fixture, such as a baseline and a candidate served side by side, no
  longer overwrite each other's `myst.yml`, which names the theme, or share a
  `_build/`. `myst start` watches the copy, so an edit to a fixture page shows
  after a restart rather than live, and `serve.sh` refuses to start on a port
  already in use rather than replace the copy a running server is serving
  ([#234](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/234))
  ([#346](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/346)).
- The release workflow (`release.yml`) runs in two jobs. `build`, with a
  read-only token, installs, tests, builds and zips the theme, and uploads the
  zip and the release notes; `publish`, the only job that can write, downloads
  them and creates the release, with `actions/download-artifact` and
  `softprops/action-gh-release` pinned to a commit SHA. Before anything is
  published, the release now also fails if the tagged commit is not on `main`,
  or if the version's changelog heading has no date
  (`## [X.Y.Z] - YYYY-MM-DD`). A tag runs the workflow of the commit it names,
  so all of this applies to tags on commits that include this change; a tag on
  an older commit runs the old workflow (CONTRIBUTING.md, "What the `main`
  check covers"). The zip's name and contents are unchanged
  ([#369](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/369))
  ([#383](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/383)).
- CI installs mystmd 1.15.0, the version pinned in
  `.github/mystmd/package.json`, which Dependabot checks weekly, instead of
  whichever release was latest at each run, and fails rather than install
  another version if it cannot read the pin; and every workflow job has a
  `timeout-minutes`, so a hung job no longer runs to GitHub's six-hour limit
  ([#369](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/369))
  ([#383](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/383)).
- A tag with a pre-release part, such as `v4.0.0-rc.1`, is published as a
  GitHub pre-release and is not marked latest, so a site can pin a release
  candidate's URL to test it while `/releases/latest` stays the last release.
  Every other `vX.Y.Z` release is marked latest, as before; the book and
  manual themes' workflows publish a pre-release version, such as
  `book-v0.2.0-rc.1`, the same way. Each workflow reads the pre-release part
  from the version in `package.json`, not from the tag, whose `book-` or
  `manual-` prefix has a hyphen of its own
  ([#398](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/398))
  ([#402](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/402)).
- The self-hosted KaTeX stylesheet and its fonts come from the shared package,
  `packages/common/katex.ts`, which now declares `katex` for every theme, so
  the lecture and book themes serve one version the same way. Nothing changes
  for a site: the built `server/` and `renderer/` are byte for byte the same
  ([#372](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/372))
  ([#386](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/386)).
- The shared colour-scheme code in `packages/common`, which a theme with a
  default colour scheme runs, keeps the reader's choice under `myst:theme`,
  the key upstream's code uses, so a choice made on a lecture page holds on
  a book page on the same site, and stores only what the reader picks, never
  a scheme the operating system picks; it warns about an invalid
  `default_color_scheme` and falls back to the theme's default; and it has a
  third, Auto, state for a shared toggle that a theme can turn on where the
  default is `system`, stored as no value. Nothing changes for a lecture site
  yet: the theme sets no default, so it runs upstream's colour-scheme code and
  its own button as before, and its CSS and server-rendered markup are the
  same apart from the hashed name of the root script. See `docs/dark-mode.md`
  ([#373](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/373))
  ([#389](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/389)).
- **The font-size choice is kept.** The toolbar's font-size control stores the
  reader's step in `localStorage` (`quantecon:font-size`), so it applies on
  every page of the site and on later visits, from the first paint, where it
  used to reset on every load. Below `md`, where the toolbar's buttons are
  hidden, the control is now in the "More actions" menu. The steps are
  unchanged: `0.9rem`, the browser's own size and `1.1rem`. The key holds a
  step name (`small` or `large`) and is per origin, so sites served from one
  origin under different paths share one choice; renaming it later would reset
  readers' choices unless the head script also read the old key
  ([#220](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/220))
  ([#355](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/355)).

### Fixed
- The site footer component applies the `className` it is passed, which it
  declared but dropped, for properties the theme's stylesheet does not set on
  the footer: its font size, line height, colour, vertical padding, opacity,
  top margin and full-width column stay the theme's. No caller passes one, so
  pages are unchanged
  ([#232](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/232))
  ([#345](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/345)).
- The contents drawer marks the page being read when it lists that page: its
  link carries `aria-current="page"`, and the entry is shown at full opacity
  and one weight step heavier than the others. Before, every entry looked the
  same and none was marked for a screen reader. The home page and pages below
  the drawer's two levels are not listed, so they get no mark, and no ancestor
  is marked instead. Opening the drawer scrolls the marked entry into view,
  without scrolling the page behind. The mark is in the server HTML, so it
  holds without JavaScript, on a static build and under a base URL
  ([#289](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/289))
  ([#352](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/352)).
- Below `md`, the "More actions" menu can be used from the keyboard. Its
  entries were plain buttons and links, which Radix's menu does not move focus
  to, so a keyboard user could open it and reach nothing in it. Each entry is
  now a menu item, reached with the arrow keys, Home, End or typeahead and
  chosen with Enter, and Downloads opens its list as a sub-menu (the right
  arrow, Enter or Space), where a long title wraps so the list stays on a
  phone's screen. Downloads and Edit are left out of the menu on a page with
  no downloads or no edit link, as Launch already was; the font-size steps
  are always there. The menu looks as it did, and the toolbar from `md` up is
  unchanged
  ([#371](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/371))
  ([#385](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/385)).
- `npm ci` works with npm 10 as well as 11: the root `katex` override is an
  explicit range rather than `$katex`, which npm 10 rejects (the root package
  does not depend on `katex`) and npm 11 silently skipped
  ([#283](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/283)).
- The release notes join every wrapped line. mawk, Ubuntu's default `awk`,
  reads the unwrapping pattern `^ {2,}` as exactly two spaces, so the
  continuation lines of a nested bullet, indented four, would have stayed on
  lines of their own, each a line break in the release body. No published
  release was affected
  ([#369](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/369))
  ([#383](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/383)).
- Every page has one icon link, under the site's base URL. The root route no
  longer declares a root-absolute `/favicon.ico`, which on a site served under
  a sub-path sat beside the base-aware link and 404ed. Root error pages render
  in the theme's own document rather than upstream's. When the site's
  configuration has loaded and an error still reaches the root (the home page
  failing to load, say), their icon and `/myst-theme.css` links carry the base
  URL too, and an edition's `lang` and `dir` apply to them, with upstream's
  English error text marked as English. When the content server cannot be
  reached there is no configuration: the icon link stays root-absolute, and
  `/myst-theme.css`, which is built from the configuration, is left out
  ([#235](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/235),
  [#367](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/367)).
- The renderer's check on its output directory no longer takes a folder whose
  name begins with two dots, such as `..manual`, for a step up to its parent.
  A `BUILD_DIRECTORY` whose path to the home directory, the current directory
  or the theme bundle started with such a folder was accepted and emptied, as
  was such a folder inside the bundle; both are now refused.
  `myst build --html` always passes `_build/html`, so only the renderer run by
  hand was affected
  ([#378](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/378))
  ([#390](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/390)).
- `sitemap.xml` and `robots.txt` name the site by its `site_url` and base path,
  as the canonical link does, instead of the host that rendered them (a static
  build's own, such as `http://localhost:3000`) without the base path. Each
  sitemap entry takes the trailing-slash form, so it is its page's canonical
  href rather than a redirect, and the home page is the site root. The
  sitemap's stylesheet and the `Sitemap:` line in `robots.txt` follow the same
  root. Without `site_url` both files still name the rendering host
  ([#248](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/248))
  ([#341](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/341)).
- `hide_toc` and `hide_search` work as documented, site-wide in `site.options`
  and on a page under `site:` in its frontmatter, a page's value winning. Both
  were accepted and then ignored, so every page kept its contents drawer and
  search. `hide_toc: true` now removes the drawer and its toolbar toggle, and
  `hide_search: true` the search control and its Ctrl+K (⌘K) shortcut
  ([#370](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/370))
  ([#384](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/384)).
- The toolbar's Downloads control is hidden when neither the project nor the
  page declares any downloads, instead of opening an empty menu, and its empty
  slot takes no space; below `md` the "More actions" menu already leaves its
  Downloads row out
  ([#212](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/212))
  ([#353](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/353)).

### Security
- Moving off Remix v1 clears every deferred Remix-family advisory
  (`@remix-run/node`, `@remix-run/react`, `@remix-run/server-runtime`,
  `@remix-run/router`, `react-router` 6.13) and the `@remix-run/dev` toolchain's
  (`ip`, `ip-address`, `@tootallnate/once`, `tar`, `toml`, `path-to-regexp`,
  `esbuild` 0.17, `vite` 5, `estree-util-value-to-estree`). `npm audit` goes
  from 126 findings (9 critical) to 94 (4 critical). `SECURITY.md` is updated to
  match ([#283](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/283)).

### Dependencies
- `typescript` 5.9 → 7.0, the native compiler, for `npm run compile` in every
  workspace. TypeScript 7 removes `baseUrl`, so the theme tsconfigs no longer
  set it; their `~/*` paths resolve from the tsconfig's own folder, for `tsc`
  and Vite alike, and the bundle is unchanged. `packages/common` now declares
  `typescript` itself, as the copy at the root stays on 5.9 for `ts-jest`
  (pulled in by `thebe-core`), which accepts only TypeScript below 6. The
  Dependabot hold on TypeScript majors goes with it
  ([#280](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/280))
  ([#344](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/344)).
- `sanitize-html` 2.17.5 → 2.18.2, with its root `overrides` entry now the
  range `^2.18.2` instead of an exact pin, and `@jupyterlab/apputils` 4.6.5 →
  4.7.7. It reaches the bundle through the Jupyter output renderers. The pin
  held it below 2.17.6, which needs Node 22.12; the theme's floor is now Node
  22.22. Advisories (all medium): GHSA-jxwj-j7wr-gfrw, GHSA-g8qq-57p8-ggw5,
  GHSA-cv27-6wvh-8x7j and GHSA-x3q4-9hxx-gx8m.
- `@myst-theme/*` and `myst-to-react` 1.3.0 → 2.1.1, `@myst-theme/prerender`
  0.3.0 (new), `myst-common` / `myst-config` 1.9.5 → 1.11.0, `myst-migrate`
  (new), `react` / `react-dom` 18.3 → 19.3 (one copy for the whole tree, by
  override), `react-router` and `@react-router/{node,express,dev,fs-routes}`
  8.5, `vite` 8; `@remix-run/*` (node, react, vercel, dev, serve,
  eslint-config) and `@vercel/node` removed. The `@myst-theme/jupyter` patch
  for nested code cells is carried over unchanged to 2.1.1, whose file it
  patches is identical to 1.3.0's
  ([#283](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/283)).
- `node-fetch` 2 and `@types/node-fetch` removed: the server loaders use Node's
  built-in `fetch`. node-fetch 2 calls `url.parse()`, which Node 24 and later
  report as DEP0169 from the theme's own bundle on every `myst build --html`
  and `myst start`; neither prints it now. Node's `fetch` refuses some URLs
  node-fetch requested (one carrying credentials, a blocked port such as
  6000), so a failed fetch of the site configuration, the favicon or the
  stylesheet is now logged with its reason, credentials removed
  ([#290](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/290))
  ([#342](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/342)).

## [3.2.1] - 2026-11-20

> Patch release for the dependency security updates merged since 3.2.0. Of the
> packages updated, only `dompurify`, `fast-uri` and `source-map-js` change code
> in the theme bundle. Consumers' requirements are unchanged.

### Changed
- The Playwright CI jobs (the visual regression, the FOUC guard and
  `/update-snapshots`) run on `ubuntu-24.04`, not `ubuntu-latest`. `ubuntu-latest`
  is now Ubuntu 26.04, where Playwright 1.60 cannot install browsers, so both CI
  jobs were failing before any test ran. The committed baselines are unchanged
  ([#272](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/272)).
- The PR preview workflow calls `JamesIves/github-pages-deploy-action@v4` and
  `marocchino/sticky-pull-request-comment@v3` directly, in place of
  `rossjrw/pr-preview-action@v1`, which still pins Node 20 versions of both. The
  preview path, the commit messages and the sticky comment's header are
  unchanged, and the QR code is gone from the comment
  ([#269](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/269)).
- Dependabot's monthly npm update is split in two: minor and patch updates in
  one grouped PR, majors in another, so a major that is really a migration no
  longer holds back the routine bumps
  ([#255](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/255)).
- Dependabot no longer proposes `katex` 0.17 or later. KaTeX 0.18 renamed its
  CSS classes, but the maths HTML on a lecture page comes from the KaTeX bundled
  in the `mystmd` CLI (0.15.6), so the theme's stylesheet has to stay on the
  0.16 class names: with the 0.18 stylesheet, superscripts, equation tags and
  root indices lose their styling, which failed the visual regression suite on
  the katex 0.18.2 bump
  ([#275](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/275))
  ([#276](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/276)).
- Dependabot no longer proposes major updates to `@myst-theme/*`,
  `myst-to-react`, `@remix-run/*`, `react`, `react-dom`, their type packages,
  `tailwindcss` or `typescript`. Each is a migration rather than a bump:
  myst-theme 2.x replaces Remix with React Router 8 and Vite (tracked in
  [#28](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/28)), and
  Tailwind 4 ([#281](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/281))
  and TypeScript 7 ([#280](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/280))
  need config changes of their own. The monthly
  major-version PR that bundled them failed every CI job
  ([#278](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/278)).
  Minor and patch updates to these packages still arrive
  ([#279](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/279)).
- The source is now an npm workspace (`packages/common`, `themes/lecture`), with
  the Tailwind content globs rebased to match. The built CSS is byte-identical
  to 3.2.0's, so nothing in the theme bundle changes
  ([#270](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/270)).

### Fixed
- The bundle's own `README.md` told consumers to pin v2.3.0 in its
  `site.template` example. It now names the current release, and
  `CONTRIBUTING.md`'s release steps include it, so it is bumped with each
  release.
- The static file server behind the `static-chrome` Playwright project
  (`tests/visual/static-server.mjs`) serves only files under its root. Its guard
  was a prefix test on the path, which a request for a sibling folder whose name
  starts with the root's (`<root>-other/`) passed. It also answers a malformed
  percent-escape with 400 instead of failing the request. Test-only: nothing in
  the theme bundle changes
  ([#277](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/277)).

### Dependencies
- `dompurify` 3.4.13 → 3.4.17. It reaches the client bundle and the server
  build, through `mermaid`, which draws diagrams. Advisories (all low):
  GHSA-6688-9rhm-gjv2, GHSA-c6gr-qvv4-5v3f, GHSA-cg2g-xh64-v4q7,
  GHSA-mrv2-3pqr-j5jr and GHSA-p98j-92pf-mc4p
  ([#265](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/265)).
- `fast-uri` 3.1.8 → 3.1.9. It reaches the server build, through `ajv`; the
  client bundle does not include it. Advisories: GHSA-w74x-v6f9-j3xg and
  GHSA-wjr9-j795-jxcr (medium), GHSA-333x-w4r6-6crp and GHSA-xhq7-xmqj-769h
  (low) ([#266](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/266)).
- `source-map-js` 1.2.1 → 1.2.2. It reaches the server build, inside `postcss`;
  the client bundle does not include it. Advisory: GHSA-68fv-2mgg-jv7q (high)
  ([#263](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/263)).
- `probe-image-size` 7.2.3 → 7.4.0, a dependency of `plotly.js`. Nothing in the
  bundle changes: the build takes plotly.js's prebuilt `dist/plotly.js` as it
  is, with its own compiled-in copy, which this update does not touch.
  Advisory: GHSA-gjj5-9665-rwrc (high)
  ([#260](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/260)).
- `handlebars` 4.7.9 → 4.7.10. Not in the bundle: it is in the dependency tree
  only through the test utilities `thebe-core` depends on (via `ts-jest`), and
  nothing the build compiles imports it, so nothing in the bundle changes.
  Advisories: GHSA-8r5x-fm3f-whwj and GHSA-p8wg-vrv2-v86f (critical),
  GHSA-xw65-4hp5-5hc7 (medium)
  ([#264](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/264)).
- `vm2` 3.11.6 → 3.12.2. Dev tooling only (`@remix-run/dev`, through
  `proxy-agent`); nothing in the bundle changes. Thirty advisories: 19 critical,
  5 high and 6 medium
  ([#259](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/259)).
- `shell-quote` 1.10.0 → 1.12.0, with its root `overrides` entry raised to
  `^1.12.0`. Dev tooling only (`concurrently`, which runs the dev scripts);
  nothing in the bundle changes. Advisory: GHSA-pqg4-j6r4-53mv (critical)
  ([#261](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/261)).
- `compression` 1.8.1 → 1.8.2, `proxy-addr` 2.0.7 → 2.0.8 and `express`
  4.22.2 → 4.22.3, which brings `path-to-regexp` 0.1.12 → 0.1.13 and its own
  `qs` 6.16.2. In this repository they are dev tooling only (`@remix-run/dev`
  and `@remix-run/serve`). The theme's server takes its copies from the zip's
  own `package.json` and the `package-lock.json` that `release.yml` resolves
  when it builds the zip, and 3.2.0's already locked `compression` 1.8.2,
  `proxy-addr` 2.0.8, `express` 4.22.3 and `path-to-regexp` 0.1.13, so nothing
  consumers run changes. Advisories: GHSA-jqcg-44mw-7w3h (`proxy-addr`,
  critical), GHSA-vc2v-76pw-4v95 (`compression`, high) and GHSA-37ch-88jc-xwx2
  (`path-to-regexp`, high). The `qs` that `body-parser` uses stays at 6.15.2,
  so GHSA-6pq8-jhm2-2vcw (medium, dev tooling only) remains open
  ([#262](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/262))
  ([#273](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/273))
  ([#274](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/274)).

## [3.2.0] - 2026-09-30

### Added
- Long code inputs and long outputs collapse behind an Expand / Collapse bar,
  from the cell's tags: `collapse-N` caps the code input and `collapse-output-N`
  the cell's outputs at N + 0.5 em of the 18px text (369px for `collapse-20`,
  the height `quantecon-book-theme` gives that tag on the lecture sites). The
  bar and a fade at the foot of the capped content appear only while the content
  overflows, so a tagged cell that fits at the reader's width shows neither: the
  server renders the bar where the line count makes the overflow certain, and
  the browser measures images, HTML and wrapped lines. The bar is a button with
  `aria-expanded` and `aria-controls`, and collapsing brings the end of the
  region back into view. Printed, or read without JavaScript, nothing is capped.
  The scroll tags (`scroll-output`, `output_scroll`, `scroll-input`) are not
  rendered: the lectures rename them to `collapse-output-24` when they move to
  this theme, as decided on QuantEcon/project-theme-parity#19
  ([#242](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/242))
  ([#246](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/246)).

## [3.1.0] - 2026-09-16

### Added
- Links that open a hover preview carry a small stacked-squares glyph after the label. `.hover-link`
  is what myst-to-react hangs on links to other lectures and to Wikipedia (which
  render a card with a thumbnail and summary) and on cross-references (which render
  an excerpt of the target); with the resting underline gone, nothing otherwise
  distinguished them from a plain link. The icon takes the size, gap and opacity
  upstream gives external links through `.link-icon`. Footnote markers and citations
  take no glyph — they lose their resting underline with everything else, and render
  as bare markers ([#176](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/176)) ([#239](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/239)).
- The landing-page `{tableofcontents}` now renders like the lecture builds'
  toctree instead of a plain bulleted list: section titles as real `<h2>`
  headings (each with a stable anchor id, so they join the "On this page"
  outline and can be deep-linked) over bulletless lists of the section's
  lectures, with every entry labelled "1. Title" — enumerator, period, title.
  The theme rebuilds the TOC from the site manifest (where the enumerator is
  a separate field) rather than re-parsing the CLI's baked "1 Title" text,
  inside a `nav` labelled "Table of contents"
  (`app/components/ProjectTOC.tsx`, `styles/front-toc.css`)
  ([#240](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/240)).

### Changed
- Code blocks render their source at 16px with a 20px line, up from the 13px
  / 17px they inherited, against the 18px prose. The 13px was JupyterLab's
  default, not a theme decision: an element rule in `thebe-core.css` applied it
  to every `<pre>`, outranking the `text-sm` on the block's wrapper. The value
  now goes on the same JupyterLab variables, scoped to the content, so the
  source block, the output Jupyter renders itself under live compute and the
  spacing thebe derives from them all follow it, and code does not change size
  when a reader switches live compute on. Stored cell outputs take the same
  16px / 20px, from 14px / 20px. The frame is unchanged: executable cells keep
  their left rule, plain fences and `{code-block}` directives keep upstream's
  fill and shadow ([#177](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/177)) ([#184](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/184)).
- Admonition, exercise, proof and dropdown bodies render at 16px, a step below
  the 18px prose, as the Sphinx lecture sites' `.admonition { font-size: .9rem
  }` does; until now nothing sized a callout and every family inherited the
  full 18px. Root-relative, so a note nested in an exercise stays at 16px
  rather than stepping down twice, and flat at every width where the Sphinx
  rule falls to 14.4px below 992px. Callout titles take the container's size;
  their weight is unchanged ([#178](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/178)) ([#185](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/185)).
- Content links no longer underline at rest. `.link` and `.hover-link` render
  undecorated and draw a solid underline in `currentColor` on hover — and now on
  keyboard focus too — where upstream underlines always, dotted for `.hover-link`.
  This is the Sphinx lecture builds' behaviour. `:visited` is still left alone ([#176](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/176)) ([#239](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/239)).

### Fixed
- The site footer's text and links clear WCAG AA in both modes once its 70%
  opacity is composited. Light-mode text at `#444` landed at 4.17:1 on white
  and links at `#0072bc` at 3.01:1; dark-mode text at `#a6a6a6` landed at
  3.92:1 on the `#222` panel. They are now `#3b3b3b` (4.54:1), `#00436f`
  (4.55:1) and `#b5b5b5` (4.55:1); the fade, the badge, the 5px rule and the
  dark link colour are unchanged. The default footer's "A theme by QuantEcon"
  link puts link text on every page that declares no footer part, so the link
  figure applies to every site ([#201](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/201)).

## [3.0.0] - 2026-09-12

### Added
- A default site footer, so a site that declares no `site.parts.footer` still
  carries the licence notice and theme credit the Sphinx lecture sites printed
  on every page: the CC BY-SA 4.0 badge, "Creative Commons License – This work
  is licensed under a Creative Commons Attribution-ShareAlike 4.0
  International." and "A theme by QuantEcon". The badge is drawn as an inline
  SVG, so nothing is fetched from `licensebuttons.net` and there is no
  root-absolute asset path to 404 on a site served under a sub-path. A site
  that declares the part replaces the whole default, credit included, which is
  how a site states other terms
  ([#203](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/203)).
- `scripts/rewrite-raw-blocks.mjs`, which rewrites Sphinx `{raw}` directives
  out of lecture sources: it deletes the notebook logo header in both its
  `{raw} jupyter` and `{raw} html` forms, turns an Our World in Data chart into
  the native `{iframe}` directive, and unfences a `colspan`/`rowspan` table so
  mystmd's HTML transform renders it. Any other `{raw}` block is reported with
  its file and line and nothing is written. mystmd renders no `raw` node, so
  until now a block's own source reached the reader as escaped text under the
  page title. The PR preview runs the script over the lecture content it
  builds, so previews show post-cutover sources and every theme PR exercises it
  ([#204](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/204)) ([#222](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/222)).
- `docs/migrating.md`, a step-by-step checklist for a lecture repository moving
  off `quantecon-book-theme`. It covers the eleven things the Sphinx build
  handled another way — three of which the Sphinx theme supplied with no
  per-repo setup at all — says for each what it replaces and what to set, and
  carries the table of Sphinx options with no counterpart here, with a reason
  for each. `myst init` carries none of these across: it never reads
  `sphinx.config`, where the lecture configs keep them
  ([#209](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/209)) ([#226](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/226)).
- A `<link rel="canonical">` on every page, from `site_url`, as the Sphinx
  lecture sites emit from `html.baseurl`. The home page's canonical is the site
  root, and every URL takes the trailing-slash form the build actually serves,
  so no canonical names a redirect. `og:url` is built by the same function, so
  the two cannot disagree. Nothing is emitted without `site_url`
  ([#207](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/207)) ([#227](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/227)).
- The "On this page" outline lists h4 subsections, which the Sphinx panel lists
  and this one left out: a reader inside an h4 saw its h3 marked with nothing
  below it. The panel is now a tree of any depth, and the Sphinx expansion rule
  applies at every level of it — the current entry's own sub-list and those of
  all its ancestors are open, while only the current entry itself is marked.
  h4 entries are indented one step further than h3s. h5 and deeper are still
  not listed
  ([#208](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/208)) ([#228](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/228)).

### Changed
- **Breaking: the Launch control is now opt-in and explicitly configured.** It
  renders only when `launch_notebook_repo` names a notebook repository *and*
  `launch_colab` is true; with either unset there is no control and no gap
  where it sat. Nothing is derived from `project.github` any more, so a site
  without a notebooks repository no longer sends readers to a repository whose
  name was guessed from the source one and may not exist — as
  `QuantEcon/lecture-wasm.notebooks`, a 404, was on every lecture-wasm page.
  `launch_repo_url`, `launch_repo_suffix`, `launch_branch`,
  `launch_notebooks_path` and `launch_source_path` are replaced by
  `launch_notebook_repo`, `launch_notebook_branch`, `launch_notebook_dir` and
  `launch_notebook_source_dir`; `launch_repo_suffix` and the `.myst` rule are
  gone. A site that relied on the guessed repository keeps its Launch link by
  naming that repository in `launch_notebook_repo` and setting
  `launch_colab: true`. The flat names are the nested paths these become once
  mystmd supports structured template options, so that migration is mechanical
  ([#205](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/205)) ([#224](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/224)).
- `PLAN.md` is closed. It opens with a note saying the plan is complete as of
  the release that closes the book-theme parity gate, that the rest is the
  planning snapshot it was written as and is no longer maintained, and where to
  look instead — `docs/` for current behaviour, the gate issue for the
  item-level record. The file itself is kept, because issues link to its lines.
  The three pieces of guidance that outlived the plan moved into
  `CONTRIBUTING.md` first: the architecture constraint (the theme never sees
  the source repository, so anything derived from it must arrive as data), the
  upstream-first rule and `UPSTREAM-CANDIDATES.yml`, and how the visual gate
  and the PR previews work
  ([#218](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/218)) ([#230](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/230)).

### Fixed
- Images in a notebook cell's outputs are centred in the content column, as
  they are on the Sphinx lecture sites. An inline matplotlib figure is narrower
  than the column, so it sat against the left edge with all the spare width
  beside it — 0px to its left and 232px to its right, for a 568px plot in the
  800px column. Both the stored outputs and the ones re-rendered when a reader
  starts live compute are covered. Tables and text outputs stay left-aligned
  ([#206](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/206)) ([#225](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/225)).
- Head links that assumed the domain root now carry the static build's base
  URL, so they resolve on a site served under a sub-path instead of 404ing at
  the domain root: the favicon and `/myst-theme.css`. `og:image` is made
  absolute against `site_url`, which a social scraper needs
  ([#207](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/207)) ([#227](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/227)).
- Documentation corrected against what the theme actually does: the toolbar's
  contents (it has no site title, and the Home, font-size and GitHub controls
  went unmentioned), the width at which the "On this page" outline appears
  (1280px, not 1024px), the dark ground's provenance (`#222` predates the
  book-theme release the lecture repos pin, and the palette is an open design
  question), what `site.title` feeds (`og:site_name` and the page-title suffix,
  not the header), and notebook output height (nothing clips a long output).
  `docs/authors.md` now says the translator names are joined in English on
  every edition
  ([#217](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/217)) ([#229](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/229)).

## [2.7.0] - 2026-09-11

### Added
- The full OpenGraph / Twitter card set the Sphinx lecture sites emit, on every
  page: `og:type`, `og:site_name`, `og:url` (from a new `site_url` option; myst's `site.domains` never reaches the theme), a site-level
  `og:image` / `twitter:image` when the page has no thumbnail (new
  `og_logo_url` / `twitter_logo_url` options, named as in the book theme),
  `twitter:site`, and `og:locale` from `current_language`. `twitter:site` had
  never rendered: upstream puts it in the root route's meta, which the article
  route's replaces under Remix v2 semantics. Phase 6 of the book-theme parity
  plan ([#92](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/92)) ([#197](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/197)).
- Collapsible stderr: a notebook cell's stderr stream is folded behind a
  "⚠ Code warnings" disclosure, closed by default, as the Sphinx build's
  `stderr-warnings.js` does. A native `<details>` around the stream at render
  time rather than DOM surgery after load, so it holds in server-rendered HTML
  without a script; stdout in the same cell stays visible
  ([#92](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/92)) ([#197](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/197)).
- A `docs/` feature reference mirroring the book theme's `docs/user/*` pages
  (configuration, layout, authors, launch, notebooks, git metadata, code
  highlighting, text colour schemes, dark mode, RTL and editions,
  announcements), each naming its `myst.yml` keys and what has no counterpart
  ([#92](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/92)) ([#197](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/197)).

### Fixed
- The "On this page" panel is pinned, tracks scrolling and lists subsections,
  as the Sphinx sites' `sticky_contents` panel does. It scrolled off with the
  page, never marked the current section (the hook computed an active id the
  component threw away) and listed h2 headings only. It is now `position:
  fixed` in the margin track (not `sticky`, which has no travel inside the
  `self-start` wrapper); the current section follows the Sphinx scrollspy rule
  (the last heading past 120px, the last section at the page bottom) and is
  marked with `aria-current`, QuantEcon blue, weight 600 and an inset rule;
  h3 entries nest under their h2 and collapse to the current branch as
  `contents_autoexpand` does, with the parent of a current subsection
  expanded but not marked; each entry's number comes from the heading itself
  rather than the list index. Capped at the viewport with an internal scroll
  behind a mask fade
  ([#182](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/182)) ([#196](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/196)).
- Desktop pages no longer overflow the viewport between 1280px and 1328px
  wide. The two-column grid's fixed tracks plus its six column gaps needed
  1328px, so in that band the grid outgrew its box: left-to-right pages
  scrolled sideways with the end of the "On this page" panel clipped, and in
  right-to-left editions the panel started off-screen. The empty track left
  of the body is now `minmax(0, 200px)` and absorbs the shortfall; from
  1328px up the layout is unchanged. An `outline-within-viewport` assertion
  covers 1280, 1300 and 1328px in both directions
  ([#198](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/198)).
- Every site option the theme reads is now declared in `template.yml`, so it
  actually arrives. The MyST CLI validates `site.options` against the
  template's declarations and drops every undeclared key, and until now only
  the six multilingual options were declared: `twitter`, `favicon`,
  `analytics_google`, `analytics_plausible`, `hide_toc`, `hide_search` and the
  five `launch_*` launcher keys were read by the theme but never reached it
  from `myst.yml`. `favicon` is a `file` option, so the CLI copies it into the
  build. A fixture assertion (`site-options` in `theme.spec.ts`) proves a
  declared option reaches the rendered page. Options the theme never read
  (`hide_outline`, `hide_title_block`, `hide_footer_links`, `outline_maxdepth`)
  are dropped from its types rather than declared as dead knobs
  ([#173](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/173)) ([#194](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/194)).
- The `favicon` option now takes effect at all. Beyond being undeclared, it
  was shadowed by a static `public/favicon.ico`, served ahead of the theme's
  favicon route on every request. That file is the QuantEcon lectures favicon
  (byte-identical to the Sphinx sites'), so it moves to
  `public/logos/lectures-favicon.png` and becomes the route's default when no
  option is set; a configured favicon is fetched from the content server as
  the CLI copied it ([#173](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/173)) ([#194](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/194)).
- The page-level `git_metadata` override is a declared option too, written as
  a YAML block string (template options are scalar-only). It previously
  survived only because the CLI leaves a page's raw `site:` block alone when
  nothing in it validates, so a page that also set any declared key (a
  translator credit, `hide_search`, and the per-lecture live-compute flag to
  come) silently lost its override. An object is still accepted
  ([#173](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/173)) ([#194](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/194)).

### Changed
- The QuantEcon logo in the "On this page" panel is smaller (100px), so it
  reads as a quiet brand mark; it stays below the list and above "Powered
  by", where the Sphinx panel keeps it
  ([#96](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/96)). Its
  entries are 15px, navigation chrome rather than reading copy, and the
  outline's inert `useOutlineHeight` scroll listener is gone
  ([#182](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/182)) ([#196](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/196)).
- The release bundle's manifest now declares Node `>=20` (it said `>=16`,
  contradicting CONTRIBUTING.md and every real floor in the repo) and installs
  the shipped lockfile with `npm ci` instead of `npm install`, so consumer
  installs from the release asset are reproducible and never mutate the
  lockfile in place ([#162](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/162)) ([#191](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/191)).

## [2.6.1] - 2026-09-10

### Fixed
- Pressing Back after following an in-page anchor no longer replaces a
  statically-built page with a bare "Application Error" screen. A `myst build
  --html` site still hydrates a live data router; React Router treats Back
  off `#anchor` (the hash being *removed*) as a real navigation and re-runs
  the loaders, a static host answers the `?_data=` fetches with the page's
  HTML, and the next `data.page` read throws. `root`, `routes/$` and
  `routes/_index` now export a `shouldRevalidate` that declines to re-run
  when neither pathname nor search changed (`app/revalidate.ts`). Every
  lecture page on a static host was one Back press from this
  ([#186](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/186)).
- The "↑ Top" control is a plain `href="#top"` fragment link, as in the
  Sphinx build, instead of a router `Link`. Rendered server-side, the router
  link resolved `#top` against the un-slashed pathname and on deployed lecture
  pages went through a 301 and a full document reload -- losing scroll
  position and any live-compute session -- where every other in-page link
  scrolled ([#186](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/186)).

### Changed
- In `myst start` (app mode) a repeated click on the currently-active link no
  longer refetches the page's loader data: the three page loaders are pure
  functions of pathname and search, so the `shouldRevalidate` guard above
  applies in both modes ([#186](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/186)).
- The Playwright harness gains a fourth server and a `static-chrome` project
  (`tests/visual/static.spec.ts`, `serve-static.sh`, `static-server.mjs`): a
  `myst build --html` of the fixture behind a plain file server, the deployed
  shape the `myst start` servers cannot exercise. It asserts no `?_data=`
  fetch fires and the page survives Back after an outline entry and after
  "↑ Top" -- the third static-only defect in a row (#138, #150, #186) to have
  shipped unguarded ([#186](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/186)).

### Dependencies
- `morgan` 1.11.0 → 1.12.0 ([#188](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/188)).

## [2.6.0] - 2026-09-10

### Added
- Code blocks are highlighted in QuantEcon's own token palette, the Sphinx
  lecture builds' default `qetheme_code_style`, in light and dark mode. MyST
  tokenises with highlight.js rather than Pygments, so the palette is mapped
  scope by scope onto the `hljs-*` classes; the mapping, and the two Pygments
  classes highlight.js has no scope for (operators and module names), are
  documented in `styles/quantecon.css`. Phase 3 of the book-theme parity plan
  ([#89](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/89)), Goal A. ([#171](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/171))
- Emphasis, strong text and definition terms render in the Sphinx builds'
  default `seoul256` text colours -- teal `em`, amber `strong` and `dt`, both
  upright at weight 550 -- through `--qe-emphasis-color`, `--qe-strong-color`
  and `--qe-definition-color` custom properties with dark-mode values, beside
  the existing `--qe-literal-color`. Only the default scheme ships: no lecture
  repo sets `color_scheme`, so the `gruvbox` / `none` switches and the
  custom-CSS hook are deferred until a consumer asks for one. Phase 3, Goal B. ([#171](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/171))
- Language switcher and `hreflang` alternates for translated editions: with
  two or more entries in the new `languages` site option the toolbar gains a
  globe-icon dropdown linking to the same page in each edition, the entry
  matching `current_language` marked current, and every page carries
  `<link rel="alternate" hreflang>` tags with the first entry as `x-default`.
  Phase 4 of the book-theme parity plan
  ([#90](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/90)). ([#174](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/174))
- Right-to-left editions: `enable_rtl` sets `dir="rtl"` on the document (and
  `current_language` now sets its `lang`, in place of the hard-coded `en`),
  with the drawer, upstream content accents and spacing mirrored and code and
  maths kept left-to-right. Phase 5
  ([#91](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/91)). ([#174](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/174))
- Translator credit in the page header from the new `translators` site option,
  with a localisable `translators_label` (default "Translated by") and a
  per-page override under `site:` in page frontmatter, on the shape settled
  across the themes on QuantEcon/workspace-themes#3
  ([#143](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/143)). ([#174](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/174))
- The site options above are declared in `template.yml`. The MyST CLI drops
  any `site.options` key the template does not declare, and can only declare
  scalar types, so `languages` and `translators` are YAML written inside a
  block string; see the README's "Multilingual editions". ([#174](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/174))

## [2.5.0] - 2026-09-05

> Headline: the toolbar and lecture typography now match the existing Sphinx
> builds — an icon-only search trigger, PT Serif headings on the Sphinx scale,
> and QuantEcon-blue content links — and every toolbar control gets a proper
> accessible name in place of a nested button. The notebook launcher collapses
> to a direct Colab link, dropping the Private JupyterHub option no lecture
> site ever configured. The "back to top" button no longer fades out of the
> page margin on load, and the WebKit FOUC guard is hardened against the
> hydration race that could turn it red for reasons unrelated to the critical
> CSS.

### Changed
- The toolbar search trigger is now a plain magnifier icon, matching the search
  affordance on the existing lecture sites and the styling of the neighbouring
  toolbar icons, in place of the boxed "Search ⌘K" placeholder. The ⌘K /
  Ctrl K keyboard hint moves into the search dialog, overlaid on the right edge
  of the text input. Because `@myst-theme/site` exports only the top-level
  `Search` component, `Search.tsx` is forked verbatim from
  `@myst-theme/site@1.3.0` into `app/components/toolbar/` apart from the
  trigger and hint placement; search behaviour, keyboard navigation and
  platform detection are unchanged
  ([#165](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/165)).
- Lecture headings now follow the Sphinx builds' typography. `h1`–`h3` are set
  in PT Serif with `h4`/`h5` kept in the sans face, sized on the Sphinx scale
  (h1 `2em`, h2 `1.7em`, h3 `1.4em`, h4 `1.2em` of the content size, so the
  scale tracks the font-scale controls), with every level at line-height 1.15
  and `h4`/`h5` at weight 900 to match the Sphinx build's measured values.
  All of it is mirrored into the critical CSS so the first WebKit paint on
  static-build navigations is already serif at the final sizes rather than
  painting the title small and swapping
  ([#166](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/166)).
- Content links are coloured to match the Sphinx lecture builds: `#0072bc`
  (5.05:1 on white, WCAG AA) with `#004979` on hover, and white in both states
  in dark mode as the Sphinx dark theme does. Both of myst-to-react's anchor
  classes are covered — `.link` for plain links and `.hover-link` for
  cross-references, citations and footnotes — via `--qe-link-color` /
  `--qe-link-hover-color` tokens in `styles/quantecon.css`, overriding the
  upstream blue-700/blue-400 at matched specificity, with the underline drawn
  in `currentColor` so it always follows the text. Colour only: the Sphinx
  builds' hover-only underline and `:visited` colour are deliberately not
  matched here. Site chrome (footer badge, back-to-top) keeps its own rules
  ([#167](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/167)).

### Removed
- The **Private JupyterHub** launch option. The toolbar's Launch control is now a
  direct link to Google Colab instead of a popover with a radio group and a
  hand-typed service URL. The demand signal this was gated on came back empty:
  the book-theme only renders its hub button when `jupyterhub_url` is set in
  `_config.yml`, and an org-wide search finds that key in no lecture repo at all
  — every flagship series configures `colab_url` alone — so the button has never
  appeared on a live QuantEcon site. The MyST version was also not the same
  feature: it had no config key, rendered unconditionally, and asked the reader
  to type a hub URL into a box whose value was `React.useState('')` and so was
  discarded when the popover closed. Verified against a live build, it also
  hardcoded a `/jupyter/hub/` path segment the Sphinx theme leaves to the
  configured URL, so it only ever addressed hubs at `<host>/jupyter/hub/` and
  could not reach a stock JupyterHub, let alone a local Jupyter server. Removing
  it drops `buildJupyterHubUrl`, the Radix popover and radio group, and the
  `launch-open.png` visual baseline; `launch-colab` now asserts the anchor's
  `href`, which also pins that the control is a link rather than a chooser.
  Re-adding hub, Binder and local-server targets is tracked as future work
  ([#87](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/87)).

### Fixed
- Every toolbar control was nesting a second `<button>` inside its real button
  or link, because the Radix tooltip trigger renders its own element by
  default: invalid HTML and a duplicate tab and screen-reader stop on each
  control. Tooltips now merge onto the real interactive element (`asChild`),
  icon-only triggers that had no accessible name get an `aria-label` (the
  mobile "more actions" menu no longer announces itself as "Downloads"), two
  stray `tabIndex` attributes on decorative icons are dropped, and tooltips
  open on keyboard focus of the actual control. Closing the search dialog no
  longer leaves its tooltip open over the trigger
  ([#165](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/165)).
- The "back to top" button no longer fades out of the page margin on load. It
  is hidden by `opacity-0` and carries a `transition-opacity`, so on any frame
  where the stylesheet is absent it painted at full opacity and then animated
  away once the sheet landed. That frame is not the first paint alone: the
  React hydration recovery ([#126](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/126))
  re-renders the head and briefly drops the stylesheet after the component has
  mounted, which is why gating the transition on mount cannot stop it. The
  critical CSS now pins the button to `opacity: 0` on the same zero-specificity
  terms as the toggle's close icon, and the WebKit FOUC guard asserts it — with
  the rule the button never paints, without it the control sees it at full
  opacity. Measured with the stylesheet delayed: 17–18 animating frames before,
  none after. Supersedes the `useMounted` approach in
  [#141](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/141).
- The WebKit FOUC guard no longer goes red for reasons unrelated to the critical
  CSS. Hydration currently fails on every page load (React #418/#423), and the
  recovery re-render restores the inlined critical `<style>` 150–240ms after
  `DOMContentLoaded` — after the control test has deliberately stripped it from
  the served HTML to prove the guard is meaningful. The measurement used to run
  from the test after `domcontentloaded`, so on a loaded runner every control
  assertion flipped at once. It now samples from an init script that fires
  in-page on `DOMContentLoaded`, before hydration is even scheduled. Both cases
  also assert their own preconditions — that the strip actually matched, and
  whether the inline block is present as sampled — so a reshaped `CRITICAL_CSS`
  reports as a stale strip pattern instead of as a run of confusing failures
  about grid layout. The underlying hydration failure remains open in
  [#126](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/126);
  carried over from [#141](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/141).

### Dependencies
- `@fontsource/pt-serif` 5.3.0 self-hosts the PT Serif heading face (400/700,
  upright and italic), routed through the same Remix/esbuild pipeline as Source
  Sans 3, so no Google Fonts request
  ([#166](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/166)).


## [2.4.0] - 2026-09-04

> Headline: lecture content now matches the typography of the existing Sphinx
> builds, and inline code stops rendering wrapped in literal backticks — a
> regression that reached every code span on every page, caused by a
> `tailwind.config.js` spread of an upstream export that is a function, not an
> object. The static-build asset fix from 2.3.1 is completed: four route and
> shared-chunk stylesheets it did not cover still shipped absolute
> `/myst_assets_folder/…` URLs, and a production build now emits zero of them
> with all 78 references resolving. The site footer and back-to-top button are
> styled to match the Sphinx builds.


### Added
- The site footer part (`site.parts.footer`) and the back-to-top button are
  styled to match the Sphinx lecture builds, with every value measured off
  python-programming.quantecon.org: 14.4px footer text at 70% opacity with an
  inline licence badge and 36px clearance above the rule and below the last
  line, and a `↑ Top` pill in QuantEcon blue (with `aria-label="Back to top"`
  kept for screen readers). The footer content column now matches the width of
  its own rule, and footer links get a readable colour in dark mode ([#155](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/155)).

### Changed
- Lecture content typography now follows the Sphinx builds, via a dedicated
  `styles/quantecon.css` imported after `@myst-theme/styles` so nothing upstream
  is forked: paragraph, list and figure rhythm in `em`, inline literals in the
  Sphinx colour (`--qe-literal-color`, with the Sphinx dark-mode value under
  `.dark`) at a root-relative size and in the monospace stack, and the `.auto`
  and `.terminal` figure-sizing classes lecture sources already use. The file's
  header documents how each rule outranks the typography plugin without
  `!important` ([#155](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/155)).
- A metric-matched `Source Sans 3 Fallback` face (local Helvetica/Arial with
  `size-adjust` and ascent/descent overrides) is declared in the critical CSS
  and appended to the `sans` stack, so the swap to the self-hosted webfont no
  longer reflows the page: measured text width moves from about 8% off target
  to under 0.5% while the woff2 is still loading ([#155](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/155)).
- The contents drawer is rebuilt on the native Popover API. The browser now
  owns its open/closed state (`popovertarget` on the toolbar toggle), so the
  drawer works on the server-rendered HTML before hydration, a closed drawer is
  `display: none` from the UA stylesheet on the very first paint — the
  critical-CSS rule that parked it off-screen is gone rather than patched —
  and its links leave the tab order and accessibility tree while closed.
  **Behaviour changes:** the drawer is now light-dismissed (`popover="auto"`):
  Escape closes it, and so does clicking or selecting anywhere outside it,
  where before it stayed open until toggled. It also closes itself when the
  search dialog opens, since a popover paints above every z-indexed layer
  including a modal's backdrop. **Browser support:** browsers without the
  Popover API (Firefox < 125, Safari < 17, which includes anything on iOS 16)
  get neither the drawer nor its toggle — the in-page outline and site
  navigation still reach every page there. A polyfill was considered and
  rejected because it runs after first paint, reintroducing the flash this
  removes; revisit if that share matters. Drawer widths now live in
  `styles/app.css` keyed on `theme(screens.*)`, so they no longer depend on
  Tailwind's emission order
  ([#130](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/130),
  [#144](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/144)).

### Fixed
- Inline code no longer renders wrapped in literal backticks.
  `tailwind.config.js` spread `themeExtensions.typography` into an object, but
  upstream exports it as a function, so the spread yielded `{}` and silently
  dropped every upstream typography setting, including the rule that removes
  the plugin's `::before`/`::after` backticks. The key is gone and the project
  values it carried live in `styles/quantecon.css` ([#155](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/155)).
- The remaining absolute asset URLs in the built stylesheets are now relative
  too. [#139](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/139)
  rewrote the stylesheets in `_assets/`, but Remix also emits route and
  shared-chunk CSS into the build root, `_shared/` and `routes/`, and the
  rewriter enumerated a single directory so it never saw them. Four such
  stylesheets shipped in 2.3.1 still pointing `--jp-icon-plotly` at an absolute
  `/myst_assets_folder/_assets/plotly-*.svg`, which resolves under `myst start`
  but 404s in `myst build --html` output and under a `baseurl` — the same defect
  [#138](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/138)
  described, in the files that fix did not cover. The script now walks the build
  directory and computes each stylesheet's prefix from its own location, since
  the depth differs (`./_assets/` from the build root, `../_assets/` from
  `routes/`), and checks every rewritten target from that stylesheet's own
  directory rather than assuming one. A production build now emits **zero**
  absolute asset URLs and all 78 references resolve
  ([#150](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/150)).
- The contents toggle icons no longer animate their first-paint correction,
  and the close icon no longer paints beside the hamburger on the pre-`app.css`
  frame. The icons now swap with `display` off the drawer's `:popover-open`
  state instead of cross-fading with `transition-all`, so there is nothing to
  animate, and a zero-specificity critical-CSS rule hides the close icon until
  the stylesheet lands
  ([#127](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/127),
  [#144](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/144)).
- The toolbar logo no longer distorts between roughly 770px and 840px, and the
  desktop control set no longer overflows the right edge in the 768–856px band.
  The logo is `shrink-0` (preflight's `max-width: 100%` was letting it clamp to
  a shrinking flex item), and the toolbar's gap, separator and padding widen at
  `lg` rather than `md`, returning about 148px to that band
  ([#144](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/144)).
- The contents toggle has a visible `:focus-visible` ring, so keyboard users
  can see where focus returns after Escape closes the drawer (WCAG 2.4.7)
  ([#144](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/144)).

## [2.3.1] - 2026-08-26

> Headline: corrects two defects in what 2.3.0 shipped. Code cells nested inside
> a directive (`{exercise}`, `{solution}`, `{note}`) drew a run button that did
> nothing; they now register with the kernel and execute. Self-hosted stylesheet
> assets 404'd in `myst build --html` output, so every KaTeX font failed and
> maths fell back to system glyphs on statically built sites; asset URLs are now
> relative and resolve in every layout. Source Sans 3 is self-hosted too,
> removing the last third-party origin from the critical rendering path.
> Consumers upgrade by bumping the pinned release URL in `site.template`.

### Added
- Visual-fixture coverage for fancy ordered lists **inside a directive**.
  `tests/visual/fixture/lists.md` gains a `prf:theorem`-wrapped stamped list,
  and `lists-markers` asserts it renders with the same `type`, `start`,
  `list-lower-roman delimiter-parens` classes and drawn marker as the
  equivalent body-level list. Every fixture list previously sat in the page
  body, so `LIST_RENDERERS` reaching the `prf:*` subtree was accidental rather
  than asserted: it works because `myst-to-react`'s proof renderer passes its
  children through the same `<MyST/>` dispatcher, and because nothing in
  `styles/lists.css` scopes a selector to body-vs-proof. Both are load-bearing
  and neither was pinned, so a change to either would silently return the ~330
  list items across the dp books' 118 `prf:*` blocks to decimal markers — a
  regression far too small in area for the snapshot diff budget, which is why
  it is asserted against the DOM
  ([#121](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/121)).

### Changed
- Source Sans 3 is now self-hosted instead of `@import`ed from
  `fonts.googleapis.com`. Google Fonts is blocked in mainland China, a
  significant share of the QuantEcon readership, and unlike the CDN stylesheets
  removed in 2.3.0 this one is the *body* font on every page rather than the
  maths on some of them. It also had the worst possible shape for a
  critical-path request: a CSS `@import`, discovered only after `app.css` had
  downloaded and parsed, so the browser could not preload it and the chain ran
  `app.css` → Google's CSS → `fonts.gstatic.com` woff2 across two extra origins.
  The font now ships from `@fontsource-variable/source-sans-3` through the same
  Remix import route the KaTeX CSS uses, so its 14 `.woff2` files are served
  from the site's own origin. The family is declared as `Source Sans 3
  Variable`, so `tailwind.config.js` and the inlined critical CSS in
  `app/root.tsx` name it that way too, with plain `Source Sans 3` kept next in
  the stack for a locally installed copy. Rendered text is unchanged in
  substance, but the `@fontsource` build's glyph metrics differ marginally from
  the Google-served static font, enough to re-wrap a line at the mobile
  viewport — so the linux mobile-chrome baselines were refreshed
  ([#148](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/148)); every
  desktop baseline is untouched
  ([#131](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/131)).

### Fixed
- Code cells nested inside a directive (`{exercise}`, `{solution}`, `{note}`, …)
  are now registered with the kernel, so their run button works and their
  outputs survive a kernel connection. `@myst-theme/jupyter`'s
  `notebookFromMdast` walked only the mdast root's direct children, so a cell at
  `root > block > exercise > block[kind=notebook-code]` never entered
  `notebook.cells` or the `idkmap` — while the renderer matches
  `block[kind=notebook-code]` at any depth and drew a run button anyway.
  Clicking it logged `no cell found on execute` and did nothing, with no error
  visible to the reader; on a live-compute page the cell's pre-baked outputs
  also blanked as soon as the kernel attached, because the active output
  renderer could not find a cell to bind to. Fixed by a third `patches/` entry
  (`@myst-theme+jupyter+1.3.0.patch`) that walks nested blocks depth-first and
  appends them in document order — which is execution order — while skipping
  `{embed}` subtrees, whose cells belong to another page's notebook and would
  otherwise collide in the shared key map. The existing
  `block > container > code` figure case and the markdown-cell fallback are
  unchanged. Note that nested cells now participate in **Run all**, so solution
  and exercise cells execute along with the rest of the page.
  ([#117](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/117))
- Self-hosted stylesheet assets no longer 404 in static builds. Remix rewrites
  every `url()` in a bundled stylesheet to an absolute `/myst_assets_folder/…`
  path, which resolves under `myst start` — the theme's own server mounts
  `public/build` there — but not in `myst build --html` output, where the assets
  land under `build/_assets/` and mystmd's rewriter only fixes up `.html`, `.js`
  and `.json`, never `.css`. So the KaTeX stylesheet self-hosted in
  [#125](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/125) loaded
  while all 60 of its font references failed, and maths fell back to system
  glyphs on every statically built site — the degradation that change set out to
  prevent. The build now rewrites those references to be relative to the
  stylesheet, which resolves identically under `myst start`, in a static build,
  and under a `baseurl` (where the absolute path was also wrong, affecting the
  per-PR preview deployments). Every rewritten target is checked to exist beside
  its stylesheet, so a wrong assumption fails the build instead of shipping
  silent 404s ([#138](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/138)).

## [2.3.0] - 2026-08-20

> Headline: lecture pages gain **in-page live compute** (a JupyterLite/Pyodide
> Power toggle in the header toolbar) and an inline **git-history changelog** on
> the page header's author line. All third-party CDN stylesheets are gone —
> KaTeX and jupyter-matplotlib are served from the site's own origin and Font
> Awesome is dropped — so maths and styling no longer degrade where
> jsdelivr/cdnjs are unreachable (notably mainland China). Consumers upgrade by
> bumping the pinned release URL in `site.template`.

### Added
- In-page live compute via Thebe (Phase 2 of [`PLAN.md`](./PLAN.md), closes #88):
  setting the standard MyST `project.thebe` config surfaces a **Power** toggle in
  the header toolbar next to Launch on notebook pages (desktop); clicking it boots
  the kernel, after which **Run / Restart / Clear** take its place and cells
  execute live. The control is the `@myst-theme/jupyter` notebook toolbar,
  portaled into the header (`ComputeToolbarSlot.tsx` → `#qe-compute-slot`) so it
  stays inside the Thebe providers while living in the always-visible header —
  no provider-tree lift. The QuantEcon default is **JupyterLite**
  (`thebe: { lite: true }`): Python runs in the browser via Pyodide, with no
  server or Binder to host; `binder:`/`server:` backends remain available through
  the same config. Pyodide package caveat (numba/JAX unavailable) documented in
  the README. Covered by a presence test scoped to the header slot and a
  disabled-path test against a second no-thebe fixture served on its own port,
  proving the toggle is gated on the project opting in ([#98](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/98)).
- Git history in page headers (Phase 1 of [`PLAN.md`](./PLAN.md)): a "Last
  changed" control on the page-header author line expands an inline changelog
  with GitHub-linked commit hashes and a full-history link, mirroring the
  `quantecon-book-theme` header. The panel opens above the header's blue
  divider, pushing it down and sitting flush on it, so the divider reads as the
  panel's own bottom edge and the changelog stays clear of the lecture content.
  It grows to fit rather than scrolling — length is bounded at the source, with
  the plugin capping entries per page (default 6). Data is injected at build
  time by a new MyST
  transform plugin (`plugins/git-metadata.mjs`, `git log --follow` per page →
  `mdast.data.git_metadata`), with a `site.git_metadata` page-frontmatter
  override for manual pinning. mystmd has no built-in last-modified support
  (jupyter-book/mystmd#2213), and plugin transforms cannot modify page
  frontmatter, hence the AST channel
  ([#83](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/83)).

### Changed
- The KaTeX and jupyter-matplotlib stylesheets are now served from the site's
  own origin instead of `cdn.jsdelivr.net`. jsdelivr is intermittently
  unreachable from mainland China, and when it is blocked the maths markup
  still renders but arrives unstyled — fractions, radicals and matrices
  collapse into run-together text. The KaTeX CSS (plus the font files it
  references) is bundled from the installed `katex` package, which also retires
  the KaTeX 0.15.2 pin in the upstream `KatexCSS` export; the 316-byte
  jupyter-matplotlib stylesheet is vendored into the Tailwind bundle, costing
  no request at all
  ([#125](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/125)).

### Removed
- The render-blocking Font Awesome 4.7 stylesheet from cdnjs. Nothing used it:
  the theme renders no `fa-*` classes (the toolbar uses the bundled
  `lucide-react` icons), and the library has been end-of-life since 2016.
  Dropping it removes a third-party origin (a DNS lookup and TLS handshake)
  from the critical rendering path
  ([#124](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/124)).

### Fixed
- Contents sidebar no longer flashes open on page load. On static builds the
  first paint can happen before `app.css` applies, leaving the panel in flow and
  fully visible; it then animated itself shut over 300ms because the transition
  predated the stylesheet. The inlined critical CSS now parks the panel
  off-screen on that first frame, and the transition is withheld until after
  mount ([#123](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/123)).

## [2.2.0] - 2026-07-16

> Headline: fancy ordered lists — `(a)` / `(i)` / `B)` markers from the QuantEcon
> mystmd fork's fancy-lists parser now render correctly in HTML site builds
> (previously they fell back to `1.` / `2.` / `3.`). Consumers upgrade by bumping
> the pinned release URL in `site.template`.

### Fixed
- The notebook-launch toolbar trigger now has an accessible name (`aria-label="Launch notebook"`); previously it exposed no name to assistive technology. Added alongside the first regression coverage of the launch popover (Colab URL + default selection — BinderHub was deliberately not added, see [#26](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/26)).
- Fancy ordered lists (`(a)`, `iv.`, `B)` — QuantEcon/mystmd#50) now render their markers instead of falling back to decimals: a custom `list` renderer maps the node's `style` to the `<ol type>` attribute plus a case-sensitive `list-*` class (HTML matches `[type=...]` case-insensitively, so CSS keyed off the attribute cannot tell `a` from `A`) and exposes `delimiter` as a `delimiter-paren(s)` class, with counter-based CSS drawing the parenthesized markers ([#100](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/100)). Interim override until the fix lands upstream in `myst-to-react` (tracked in QuantEcon/mystmd#51). Covered by a new `lists` visual-regression fixture page whose markers are stamped by a fixture-local transform (`fancy-lists.mjs`) — so the coverage is independent of whether the building CLI parses fancy-list markers — plus DOM-level marker assertions (`lists-markers`), since a wrong marker case moves too few pixels for the snapshot diff budget.

### Added
- Per-PR rendered previews on GitHub Pages (`.github/workflows/preview.yml`): each PR statically builds the real `lecture-python-programming` lectures with the candidate theme (`myst build --html`, including the build-time Jupyter Book → MyST upgrade) and publishes to `gh-pages` at `pr-preview/pr-<n>/` with a sticky link comment and teardown on close. Self-contained on `GITHUB_TOKEN` — no external preview service.

### Removed
- Retire the `make deploy` / `deploy-theme` targets — releases ship exclusively via the tag-triggered GitHub Release workflow, and the legacy build repo (`QuantEcon/quantecon-theme`) is archived. `make build-theme` now assembles the bundle locally instead of cloning the archived repo (so the CI test harness no longer depends on it), and a new `make build-zip` produces the release-equivalent zip for local artifact testing ([#81](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/81)).

## [2.1.0] - 2026-06-11

> First release published through the tag-triggered pipeline, from the renamed
> `quantecon-theme.mystmd` repo (Phase 0 of [`PLAN.md`](./PLAN.md)).

### Added
- Visual-regression CI gate: a `visual` job pixel-diffs the fixture (desktop + mobile Chromium, now including a sidebar-open snapshot — the off-canvas sidebar was invisible to the existing full-page shots) against committed platform-suffixed baselines on every PR, posts a 🎭 results summary comment, and uploads report/diff artifacts; baselines are refreshed by commenting `/update-snapshots` (or `/update-new-snapshots`) on the PR ([#78](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/78)).
- Tag-triggered release pipeline (`.github/workflows/release.yml`): pushing a `vX.Y.Z` tag builds the theme, assembles the bundle (with `template.yml`'s `version` stamped from `package.json` so they cannot drift), and publishes a GitHub Release with `quantecon-theme.zip` attached, using the version's changelog section as the release notes ([#77](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/77)).

### Fixed
- Top-level (level-1) TOC pages now render as clickable links in the Contents sidebar when they have a slug, so flat-TOC projects are navigable; slug-less grouping titles remain plain headers ([#76](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/76)).
- Safari/WebKit flash of unstyled content (FOUC) on page navigation: inline a zero-specificity (`:where(...)`) critical-CSS block (base font + `.simple-center-grid` layout) in the document `<head>` so the first paint is already styled before the linked stylesheet applies ([#66](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/66)).

### Security
- Resolve backward-compatible Dependabot advisories via npm `overrides` — `uuid` (`^11.1.1`), `ajv` (`^8.18.0`), and `cookie` (`^0.7.0`, used by Remix's cookie session); add `SECURITY.md` documenting the dependency posture and triage for the remaining deferred alerts ([#68](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/68)).
- Patch `shell-quote` and `ws` via version-scoped npm `overrides`; refresh the `SECURITY.md` triage ([#75](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/75)).

## [2.0.0] - 2026-06-04

> Major release: the substantial `@myst-theme` 0.14 → 1.x upgrade, a technical-review
> pass, and a modernised release/test setup (Phase 0). It is a **major** bump because
> it carries backwards-incompatible changes for consumers: `@myst-theme` v1.0.0's new
> notebook output-node AST (content built with an older `mystmd` may not render
> correctly) and a raised runtime requirement (Node `>=14` → `>=20`). The previously
> deployed bundle (`QuantEcon/quantecon-theme`) was **v1.1.1** and predates everything
> below; a `make deploy` ships it.
>
> The three "Fixed" items marked **(1.x regression)** are bugs the upgrade itself
> introduced. They never reached users — they were caught pre-release by validating the
> build against the visual-regression harness and real `lecture-wasm` content before
> deploying.

### Changed
- Upgrade all `@myst-theme/*` packages from `0.14.x` to `1.3.0`, and `myst-common`/`myst-config` to `1.9.5`, tracking current upstream [`myst-theme/book`](https://github.com/jupyter-book/myst-theme/tree/main/themes/book) ([#30](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/30) brought 0.14→1.1.2; later bumped to 1.3.0 to match latest upstream). **Upstream breaking change:** `@myst-theme` v1.0.0 introduced a new AST structure for notebook output nodes ([jupyter-book/myst-theme#571](https://github.com/jupyter-book/myst-theme/pull/571)).
- Raise the Node engine floor from `>=14` to `>=20` (drops EOL Node 18) and move local/CI tooling to **Node 24** (`.nvmrc` + CI + release workflow), matching upstream's build; bump release-workflow actions v3 → v4 ([#31](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/31)).

### Added
- Playwright visual-regression harness: renders a small fixture project (plain Markdown + a notebook) through a live `myst start` against a chosen theme version and snapshots each surface, so styling/markup regressions across the upgrade are caught before deploy ([#60](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/60)).
- CI workflow (`.github/workflows/ci.yml`) running type-check (`npm run compile`) and a production build (`npm run prod:build`) on every push/PR to `main` ([#31](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/31)).
- `CONTRIBUTING.md` documenting development setup, available scripts, project structure, commit conventions, and the release process ([#31](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/31)).

### Fixed
- **(1.x regression)** Every page returned HTTP 500 under `@myst-theme` 1.x (`useBannerState must be used from within a BannerStateProvider`). Wrap the page tree (article **and** error page) in `BannerStateProvider` so the new `useBannerState`/`useSidebarHeight` hooks resolve ([#61](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/61)).
- **(1.x regression)** The article body rendered full-bleed (flush-left, no centered content column, right-hand "On this page" margin swallowed). `@myst-theme` 1.x emits `.col-screen` in a later cascade layer than our base-layer centering rule, so the body's `col-screen` wrapper won; drop it so blocks fall back to the centered `col-body` default (matching upstream's `myst-content-blocks` pattern) ([#62](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/62)).
- **(1.x regression)** Pages flashed continuously (a hard-reload loop) and the in-page "On this page" outline never rendered. Keep `@remix-run/*` pinned to `~1.17.0` (restoring the long-standing v1.0.1 pin; reverting the [#29](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/29) bump to 1.19) — Remix 1.19's client calls `window.location.reload()` whenever `window.__remixContext.url` is undefined, which it always is under the mystmd CLI's SSR. Adds `.npmrc` `legacy-peer-deps=true` and an explicit `typescript` devDependency so installs accept `@myst-theme/site`'s stricter `^1.19` peer range ([#63](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/63)).
- `aria-label` typo (`aira-label`) in `ProjectFrontmatter.tsx` — the authors section is now exposed to screen readers ([#31](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/31)).
- Missing React `key` prop on author `<span>` elements built in a `.reduce()` in `ProjectFrontmatter.tsx` ([#31](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/31)).
- Swapped `SidebarToggle.tsx` ARIA labels so each matches its visible icon state ("Show"/"Hide table of contents") ([#31](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/31)).
- TypeScript errors surfaced by the new CI: add `@types/lodash.throttle`; wrap `Buffer` in `new Uint8Array(...)` for the `Response` body in the `[objects.inv]` and `[favicon.ico]` routes ([#32](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/32)).

### Security
- Add `overrides` for `prismjs` (`^1.30.0`, GHSA-x7hr-w5r2-h6wg DOM-clobbering) and `katex` (`^0.16.21`, five CVEs), resolving those advisories ([#29](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/29), [#30](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/30)). The remaining `npm audit` findings live in the older Remix v1 build toolchain (esbuild/webpack and friends); pinning `@remix-run/*` back to `~1.17.0` for rendering correctness (see Fixed, [#63](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/63)) keeps those present until the Remix v2 migration ([#28](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/28)).

### Dependencies
- Numerous Dependabot security updates merged, including `webpack`, `vite`, `vm2`, `tar-fs`, `lodash`/`lodash-es`, `qs`/`express`, `js-yaml`, `form-data`, `brace-expansion`, `@babel/*`, `diff`, and `minimatch`.

## [1.1.1] - 2025-06-13
> Deployed to the bundle repo on 2025-06-13. The source version-bump PR
> ([#8](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/8)) was merged much later,
> on 2026-02-25, as bookkeeping — it did not change what users were running.

### Fixed
- Strip the `.myst` suffix from the derived `org/repo` when building Colab / JupyterHub launch URLs, so lecture repos named `lecture-*.myst` produce working notebook links (`6e39113`, [#4](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/4)).

### Removed
- Dropped the no-longer-needed `@types/react-syntax-highlighter` patch ([#8](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/8)).

## [1.1.0] - 2025-02-28

### Changed
- Update `@myst-theme/*` to `0.14.0` (`df3bcd4`, [#2](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/2)).

## [1.0.6] - 2025-02-18

### Changed
- Update the margin Outline ("On this page") text (`9071f34`).

## [1.0.5] - 2025-02-17

### Changed
- Use `useLinkProvider` for internal links instead of constructing them directly (`dd76b21`).

## [1.0.4] - 2025-02-17

### Fixed
- Fix a missing slash in generated links (`26772b0`).

## [1.0.3] - 2025-02-17

### Fixed
- Fix Home, Contents, and ProjectHeader link targets (`c0369e8`).

## [1.0.2] - 2025-02-17

### Fixed
- Fix `baseurl` handling in the toolbar and outline links (`73c72f2`).

## [1.0.1] - 2025-02-17

### Changed
- Pin to `remix@1.17` for compatibility (`8066c00`).

## [1.0.0] - 2025-02-14

### Added
- Initial version of the QuantEcon MyST theme: Remix + `@myst-theme` book theme with QuantEcon branding, toolbar (home, search, fullscreen, font scaling, dark mode, downloads, Colab/JupyterHub launch, edit-on-GitHub), content-driven site footer, and bundled brand assets.

[Unreleased]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v4.0.0-rc.2...HEAD
[4.0.0-rc.2]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v4.0.0-rc.1...v4.0.0-rc.2
[4.0.0-rc.1]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v3.2.1...v4.0.0-rc.1
[3.2.1]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v3.2.0...v3.2.1
[3.2.0]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v3.1.0...v3.2.0
[3.1.0]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v3.0.0...v3.1.0
[3.0.0]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v2.7.0...v3.0.0
[2.7.0]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v2.6.1...v2.7.0
[2.6.1]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v2.6.0...v2.6.1
[2.6.0]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v2.5.0...v2.6.0
[2.5.0]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v2.4.0...v2.5.0
[2.4.0]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v2.3.1...v2.4.0
[2.3.1]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v2.3.0...v2.3.1
[2.3.0]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v2.2.0...v2.3.0
[2.2.0]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v2.1.0...v2.2.0
[2.1.0]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v2.0.0...v2.1.0
[2.0.0]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v1.1.1...v2.0.0
[1.1.1]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v1.0.6...v1.1.0
[1.0.6]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v1.0.5...v1.0.6
[1.0.5]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v1.0.4...v1.0.5
[1.0.4]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v1.0.3...v1.0.4
[1.0.3]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v1.0.2...v1.0.3
[1.0.2]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/QuantEcon/quantecon-theme.mystmd/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/QuantEcon/quantecon-theme.mystmd/releases/tag/v1.0.0
