# Changelog — QuantEcon book theme

All notable changes to the book theme (`themes/book`, released as
`quantecon-theme-book.zip` on `book-vX.Y.Z` tags) are recorded here, in the
[Keep a Changelog](https://keepachangelog.com/) format. The lecture theme
keeps its own changelog in `themes/lecture/CHANGELOG.md`.

## [Unreleased]

### Fixed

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
