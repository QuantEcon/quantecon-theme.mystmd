# Changelog — QuantEcon book theme

All notable changes to the book theme (`themes/book`, released as
`quantecon-theme-book.zip` on `book-vX.Y.Z` tags) are recorded here, in the
[Keep a Changelog](https://keepachangelog.com/) format. The lecture theme
keeps its own changelog in `themes/lecture/CHANGELOG.md`.

## [Unreleased]

### Fixed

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

## [0.1.0] - unreleased

> The theme runs on React Router 8 and Vite with `@myst-theme/*` 2.1.1, as the
> lecture theme does. A book needs **mystmd 1.11.0 or later** (QuantEcon/mystmd
> from `qe-v11`) for `myst build --html`, and **Node 22.22 or later**.

### Changed

- The bundle is two self-contained builds, `server/` for `myst start` and
  `renderer/` for `myst build --html`, with every dependency compiled in, so
  there is nothing to install and no lockfile in the zip.
- The reader's colour choice is kept in `localStorage` on every kind of site;
  the theme cookie and its `/api/theme` route are gone, as upstream's are.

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
- The cover's drawn book takes the project's `thumbnail` as its cover art.
- PR previews build *Economic Networks* with the book theme, at
  `pr-preview/pr-<n>/book/` beside the lecture preview
  ([#271](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/271)).
- Chapters written as notebooks: their stored outputs render, and a
  `{figure}` can embed one. Live compute is off
  ([#271](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/271)).
