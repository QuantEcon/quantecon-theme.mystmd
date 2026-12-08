# Changelog — QuantEcon book theme

All notable changes to the book theme (`themes/book`, released as
`quantecon-theme-book.zip` on `book-vX.Y.Z` tags) are recorded here, in the
[Keep a Changelog](https://keepachangelog.com/) format. The lecture theme
keeps its own changelog in `themes/lecture/CHANGELOG.md`.

## [Unreleased]

### Added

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

### Changed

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
