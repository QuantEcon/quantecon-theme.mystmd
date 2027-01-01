# QuantEcon manual theme (`themes/manual`)

The QuantEcon manual theme for MyST, for manuals that readers follow step by
step: procedures, policies and reference pages, grouped as the manual's
contents. Its layout and type are those of the QuantEcon Translation Manual
([published copy](https://quantecon.github.io/project-translation/)), with the
lecture theme's link blue, `#0072bc`, as its accent. It is
`@quantecon/manual-theme`, a React Router app on the shared
[`packages/common`](../../packages/common), and ships as
`quantecon-theme-manual.zip` on its own `manual-vX.Y.Z` tag series.

A manual is written in stock MyST. The theme adds no directive or role and
needs no plugin, so the same pages build under any MyST theme, drawn in that
theme's style.

## Using it

```yaml
# myst.yml
site:
  template: https://github.com/QuantEcon/quantecon-theme.mystmd/releases/download/manual-v0.3.0/quantecon-theme-manual.zip
```

Pin a release: each is on the repository's
[releases page](https://github.com/QuantEcon/quantecon-theme.mystmd/releases)
under its `manual-vX.Y.Z` tag. To try a build of `main` instead, run
`make build-manual` at the repository root and point `site.template` at the
absolute path of `.deploy/quantecon-theme-manual`.

`myst start` serves the manual with the theme, and `myst build --html` exports
it as a static site with the theme's own renderer, which needs mystmd 1.11.0
or later. CI tests the theme with the current mystmd release (1.15.0 when this
was written), and the built theme needs Node 22.22 or later.

### A manual written as a Jupyter Book

`myst init` converts a Jupyter Book manual (`_config.yml` and `_toc.yml`):

```sh
cd manual    # the folder that holds _config.yml and _toc.yml
myst init    # answer yes to the upgrade: it writes myst.yml
```

It writes `myst.yml` from the two files, keeps them as hidden `.bak` files,
and sets `site.options.folders: true`, so each page's URL follows its folder.
Then set `site.template` as above. If the manual's repository is private and
its site public, delete `project.github` from the new `myst.yml`: without it
the pages carry no source or edit links into that repository.

## What a page looks like

Every page, the error pages included, sits in one shell:

- **The header**, which stays at the top: the manual icon (a bound book with
  a bookmark ribbon, in the accent), the word "QuantEcon" and the manual's
  name, the "In development" chip on a manual still being written
  ([A section in development](#a-section-in-development)), search, the colour
  toggle, which names the scheme in use, and, below 900px, a **Contents**
  button.
- **The contents**, from the `toc` in `myst.yml`: the index page first, named
  by its `short_title` (else its `title`), then each `title:` group as a
  heading over its pages, with the current page marked. They are one level
  deep: a `title:` inside a group starts a group of its own, and pages nested
  under a page are listed flat. A toc `url:` entry is listed where it stands,
  with an arrow, and opens in a new tab unless it sets `open_in_same_tab`.
  Each group opens and closes from its title, whose row ends with a chevron
  and, while the group is closed, its number of entries. Every group starts
  open, unless the `contents_open` site option names the ones that do; the
  current page's group is always open, and a reader's choices hold as they
  move between pages, kept in the browser tab's session storage. Below 900px
  the contents are a drawer under the header; without scripts they follow
  the text, and the groups still open and close. A site can put its logo at
  the foot of the contents ([A logo at the foot of the contents](#a-logo-at-the-foot-of-the-contents)).
- **The page header**: the page's contents group as an eyebrow (none on the
  index), the title, the `subtitle` as a lede, and the `date` as "Last
  updated" ([Page frontmatter](#page-frontmatter)).
- **The page bar**, once the page's title has scrolled up under the header:
  a slim bar under the header that names the page as its header does, its
  contents group in muted capitals and then its title ("REVIEWING A LECTURE
  › How a review round works"), or the title alone on a page in no group. It
  is one line high, in the header's background with a rule below, and as
  wide as the text; below 900px, where the contents are a drawer, it runs
  the width of the window, and the open drawer covers it. It goes when the
  title is back in view. It takes no room in the page, so the text does not
  move as it comes and goes, and it fades in and out, at once under reduced
  motion. A heading, or anything else a link leads to, stops below it. The
  home page has none: its title is most often the manual's own name, which
  the header shows just above. It is not printed, and without scripts it
  never shows.
- **The text**, about 70 characters wide. Each `##` and `###` heading has a `#`
  link to itself, shown on hover or keyboard focus.
- **Edit this page**, at the foot of the text, when the page has an edit URL
  ([The "Edit this page" link](#the-edit-this-page-link)).
- **On this page**, from 1200px: the page's `##` headings when there are two
  or more, with the one being read marked: the first heading between the foot
  of the header and 40% of the way down the window, or, while none is there,
  the last one marked. A long outline scrolls on its own.
- **Previous and Next**, in contents order, past any toc `url:` entry.
- **The footer**: the manual's `footer` part, or its name
  ([Template part](#template-part)), on the left, and the credits on the
  right: "A theme by" and QuantEcon's logo, small and muted, one link to
  [quantecon.org](https://quantecon.org), then "· Made with MyST", a muted
  text link to [MyST's page for that credit](https://mystmd.org/made-with-myst),
  both opening in a new tab. Below 720px the credits go under the text, and
  below 600px MyST's goes on a line of its own.

The header's name is the project's `title`, else the site's (`site.title`),
less a leading "QuantEcon": the header shows "QuantEcon" before every
manual's name, so "Operations Manual" and "QuantEcon Operations Manual" both
read "QuantEcon Operations Manual". Below 480px wide the word "QuantEcon" is
hidden on screen, and stays in the link's accessible name. The footer, with
no `footer` part, shows the same title as written.

The manual icon marks every site built on the theme as a manual; it names no
one, as the footer's credit says whose theme it is. It is drawn into the page
([`app/icon.ts`](./app/icon.ts)) on a 24-unit grid in 2-unit strokes, in one
colour, `--qm-accent`, in both modes. It is 24px square, about the height of
the bars of QuantEcon's logo that it replaced ([#411]), and 20px below 600px,
which leaves room for the manual's name at 360px.

The footer's credit is QuantEcon's logo, the menubar logo of QuantEcon's
website (`assets/img/qe-menubar-logo.svg` in QuantEcon/website): its bars and
the wordmark "QuantEcon", 22px tall, drawn into the page, so no page requests
it. The bars keep the brand's four colours in both modes; the credit's words
and wordmark are drawn in the footer's text colour, `--qm-muted`, and in
`--qm-fg` under the pointer.

The browser tab shows the page's `short_title` (else its `title`), then the
site's `title`, else the project's: "Reviewing on GitHub · QuantEcon
Translation Manual". The header reads the two titles the other way round, so
a manual that sets both shows the project's in the header and the site's in
the tab. The home page (the project's index page) has a larger title, and its
header is no wider than 46rem.

### The "Edit this page" link

Each page shows an "Edit this page" link at the foot of its text when mystmd
gives the page an edit URL. The link opens in a new tab. mystmd gives every
page one once the project's `github` is set and the manual is built from a
git clone, pointing at the page's file on the default branch, and a page can
also set its own `edit_url`. To turn the link off for every page, set
`edit_url: null` under `project:` in `myst.yml`; set it in one page's
frontmatter to turn it off for that page alone:

```yaml
# myst.yml
project:
  github: https://github.com/QuantEcon/quantecon-theme.mystmd
  edit_url: null
```

`myst init` does not carry a Jupyter Book's `html.use_edit_page_button: false`
across: it copies `repository.url` to `project.github`, so a converted book
links readers into its repository until you add `edit_url: null`. The theme
shows no repository or issue buttons.

## Site options

Set under `site.options` in `myst.yml`. They are declared in
[`template.yml`](./template.yml), and the MyST CLI drops any option a theme
does not declare. None has a default in `template.yml`: the defaults below are
the theme's own.

| Option | Value | Default | What it does |
| ------ | ----- | ------- | ------------ |
| `default_color_scheme` | `light`, `dark` or `system`, in any case | `light` | The colour scheme a reader sees until they choose one with the header's toggle, and any other value is read as `light`. With `system` the page follows the reader's operating system, and changes when it does: the toggle shows **Auto** until the reader chooses, and steps Light, Dark, Auto and round again. With `light` or `dark` it switches between the two ([Auto on a site with a fixed default](#what-the-theme-does-not-do)). A reader's choice of Light or Dark is saved in their browser, under the `myst:theme` key the lecture and book themes use too, and wins over the default; choosing Auto clears it ([#389]). |
| `noindex` | a list of site paths, or one path | none | Keeps the pages at and below those paths out of search engines. With `/` listed, the header shows an "In development" chip too ([A section in development](#a-section-in-development)). |
| `contents_open` | a list of toc group titles, or one title | none | The groups of the contents that start open, matched as the toc writes their titles, ignoring case; every other group starts closed, showing its number of entries. The current page's group is always open. Without it every group starts open. A reader opens and closes each group from its title either way. |
| `logo` | a file, relative to `myst.yml` | none | An image at the foot of the contents, centred, such as the logo of the organisation the manual is for ([A logo at the foot of the contents](#a-logo-at-the-foot-of-the-contents)). Without it the contents end with their last entry. |
| `logo_dark` | a file, relative to `myst.yml` | `logo` | The logo in the dark scheme. |
| `logo_alt` | text | empty | The logo's alt text. Without it the logo is decorative. |
| `logo_url` | an `http` or `https` URL, such as `https://quantecon.org` | none | Makes the logo a link to that URL, which opens in a new tab. |
| `site_url` | the manual's public URL, such as `https://manual.quantecon.org` | none | The origin `sitemap.xml` names its pages under, and `robots.txt` the sitemap. Both always add the base URL the site is built for, and give each page in the trailing-slash form; without `site_url` their origin is the host that rendered them, which for `myst build --html` is a placeholder, `http://pre.render`. The manual uses it for these two files only: unlike the lecture and book themes ([#341]), it emits no canonical link or `og:url`. |
| `favicon` | a file, relative to `myst.yml` | the manual icon | Served as `favicon.ico` at the site's root, under its base URL if it has one, and linked from every page. Without it the theme serves its own, the manual icon in white on a tile of the accent, at 16 and 32px, from its build ([`app/favicon.svg`](./app/favicon.svg)). |
| `analytics_google` | a Google Analytics key | none | Adds Google Analytics to every page. |
| `analytics_plausible` | a Plausible domain | none | Adds Plausible Analytics to every page. |

`folders`, which `myst init` sets, is read by mystmd rather than the theme.
With `folders: true` a page's URL follows its folder (`elements/callouts.md` is
served at `/elements/callouts/`); without it every page is served at the top
(`/callouts/`).

### A logo at the foot of the contents

```yaml
# myst.yml
site:
  options:
    logo: logos/qe-menubar-logo.svg
    logo_dark: logos/qe-logo-large.png
    logo_alt: QuantEcon
    logo_url: https://quantecon.org
```

`logo` puts an image at the foot of the contents, centred under a rule, 28px
tall and no wider than the contents. The options are MyST's own names for a
site's logo, which the stock book theme reads too, and `logo` and `logo_dark`
are files: mystmd copies each into the build, so the page loads it from the
site itself. The theme sets none, so a manual for any organisation can show
its own; QuantEcon's manuals set QuantEcon's, as the fixture manual does with
the settings above.

- **Where.** The logo is pinned to the foot of the contents. From 900px wide
  the contents are as tall as the window below the header, and the logo sits
  at their foot on every page, so it is in sight without scrolling; when the
  list is longer than the window it scrolls above the logo, behind it, and an
  entry the keyboard moves to is scrolled clear of the logo, focus ring and
  all. Below 900px the logo is at the foot of the drawer, and without scripts
  it follows the contents, under the text.
- **Dark scheme.** With `logo_dark` the dark scheme shows that file and the
  light scheme `logo`; without it, `logo` is shown in both, so choose one that
  reads on both backgrounds or set `logo_dark`. Without scripts the light
  scheme's is shown, as the page is drawn light.
- **Alt text and link.** With `logo_alt` the image has that alt text;
  without it the image is decorative, with empty alt text: the header link
  already names the manual, and the site's name need not be what the logo
  shows. `logo_url` makes the logo a link that opens in a new tab, as the
  footer's credit does, named by the alt text, or without it by the host the
  link leads to, then "(opens in a new tab)". A `logo_url` that is not an
  `http` or `https` URL is ignored.

The fixture's files are QuantEcon/website's own, byte for byte: its menubar
logo, and for the dark scheme `assets/img/qe-logo-large.png`, its bars alone.
The menubar logo's wordmark has no fill of its own, so it draws black, and the
website has no light-on-dark logo with the wordmark.

### Template part

| Part | What it does |
| ---- | ------------ |
| `footer` | The footer at the foot of every page, written in MyST under `site.parts.footer`. Without one, the footer shows the manual's name. |

```yaml
# myst.yml
site:
  parts:
    footer: |
      QuantEcon Translation Manual. In development: pages change as the process settles. See [What's changed](changes.md).

      Maintained by [\@mmcky](https://github.com/mmcky) for [QuantEcon](https://quantecon.org).
```

MyST reads `@name` as a citation, so a mention is written `\@name`, in the
footer and on pages alike.

## Writing a manual

Each MyST example below is copied from a page of the fixture manual in
[`tests/fixture`](./tests/fixture), which the theme's tests build and check,
so a local build of the fixture shows how it is drawn. The element pages are
`elements/callouts.md`, `elements/steps.md`, `elements/reference.md`,
`elements/diagrams.md` and `elements/cards.md`, and a notebook,
`elements/outputs.ipynb`, saved with its outputs
([Cell outputs](#cell-outputs)). One more notebook, `elements/figures.ipynb`,
is at `/figures/` but not in the contents
([Images in dark mode](#images-in-dark-mode)).

### Page frontmatter

```markdown
---
title: What's changed
subtitle: "Changes to this manual, newest first. The manual is in development, so its pages change as the process settles."
description: "Dated changes to the QuantEcon Translation Manual, newest first."
date: 2026-10-23
---
```

- `title` is the page's heading. A `short_title` names the page in the
  contents, the previous and next links and the browser tab instead: the
  fixture's index page is titled "Translating QuantEcon lectures" and named
  "Welcome".
- `subtitle` is the lede under the title.
- `description` is the page's meta description.
- `date` is shown under the lede as "Last updated 2026-10-23", or under the
  title on a page with no `subtitle`. A page without one shows no date.

Set `date` on each page, as a plain `YYYY-MM-DD`:

- **Not in `myst.yml`.** mystmd copies a `project.date` into every page that
  sets none, and the page's data does not say which date is the page's own. So
  the theme takes a page date equal to the project's as inherited and shows
  nothing, also on a page that sets that day itself.
- **Without a time.** mystmd turns an unquoted timestamp such as
  `2026-10-06T23:30:00-05:00` into its UTC day, 2026-10-07, before the theme
  sees it. The theme shows the day as written, in ISO form.
- A date that is not a real day shows nothing, and mystmd reports it in the
  build.

### Callouts

Callouts are MyST admonitions. A callout of a kind starts with a label that
names the kind, and takes the colours of one of three families, the accent,
the surface or caution:

| Markup | Drawn as |
| ------ | -------- |
| `{note}` | the accent tint, labelled "Note" |
| `{important}` | the accent tint with an accent border and a filled label |
| `{tip}`, `{seealso}`, `{hint}` | the surface colour, labelled "Tip", "See also" or "Hint" |
| `{admonition}`, or a callout of any kind, with `:class: rule` | the caution tint, labelled "Rule", with the whole title in the caution colour |
| `{warning}`, `{caution}`, `{attention}`, `{danger}`, `{error}` | the caution tint, with the kind's label |
| `{admonition}` with a title | the surface colour, with the title and no label |
| `{admonition}` with a title and `:class: tip` (or another kind) | that kind's callout, with the title |

The title follows the label unless it only repeats the kind's name, or, on a
rule, the directive's: a `{warning}` with `:class: rule` and no title of its
own is labelled "Rule" alone. A callout inside another keeps its own kind's
look. A callout with a `:label:` can be linked to as `[text](#label)`.

A note, with a title:

```markdown
:::{note} No sync during initial translation
While your edition is in its initial translation, it receives no sync pull requests. Each lecture is drafted from the English as it is on the day it is drafted. Sync starts once the edition is complete. See [How a review round works](../review-round.md).
:::
```

A tip:

```markdown
:::{tip}
Read the whole lecture in the preview first, then make your suggestions on the pull request.
:::
```

A rule, with a label and a link to it:

```markdown
:::{admonition} Do not use AI tools
:class: rule
:label: rule-no-ai
Do not use AI tools at any point in your review. That means no chat assistants, no machine translation, no Copilot on GitHub and no translate feature in your web browser.

Dictionaries, textbooks, the glossary and colleagues are all fine. See [Review by hand](https://quantecon.github.io/project-translation/review-by-hand.html).
:::

If you used an AI tool by mistake, say so on the pull request. The [rule above](#rule-no-ai) still applies to the rest of your review.
```

A warning:

```markdown
:::{warning}
Do not merge a review pull request yourself, even when GitHub shows you the button. \@mmcky merges each one, because each merge is tied to a change in the engine.
:::
```

An important callout:

```markdown
:::{important}
Choose **Approve** even when you have made many suggestions. On a review pull request, your approval means that your review is complete.
:::
```

A see-also callout:

```markdown
:::{seealso}
- [Reviewing on GitHub](../reviewing-on-github.md), for how to suggest a change to a line.
- [Vocabulary](../vocabulary.md), for the words this manual uses.
:::
```

A titled admonition, with no kind:

```markdown
:::{admonition} Where to ask
Ask on the line your question is about, in a plain comment with no suggestion in it. For a remark about the whole lecture, write it in your summary when you submit, or on the **Conversation** tab.
:::
```

A dropdown shows only its title until the reader opens it (add `:open:` to
start it open). A plain `{admonition}` dropdown with no title opens from a row
labelled "Details". A note as a dropdown:

```markdown
:::{note} When sync starts
:class: dropdown
Once an edition is complete and runs on a stable release of the engine, sync pull requests carry later changes from the English lectures to it. See [How a review round works](../review-round.md).
:::
```

### Step lists

A procedure is an ordered list inside a `div` with the class `steps`. Each
step gets a numbered marker, and a line joins the markers from the first step
to the last. A step that opens with bold text shows it as the step's title, on
a line of its own.

```markdown
:::{div}
:class: steps
1. **\@mmcky posts the questions.** They are numbered. Each question gives the options, the line numbers concerned and our guess.
2. **You answer by number, in one comment.** One word for each question is often enough. Partial answers are welcome.
3. **\@mmcky reads your answers back.** The reply restates your answers and says what will be done with each one. If anything in it is wrong, say so.
4. **\@mmcky closes the issue.** The closing comment says where each answer went: a glossary entry, a rule or an engine release.
:::
```

A list inside a step keeps its own markers and numbers, and a step can run to
more than one paragraph. A step is no wider than the list: a code block or a
table in it that is wider scrolls inside its own frame. To stop a procedure
for a note, close the `div`, write the note, and continue in a new `steps` div
whose list starts at the next number; its markers count on from there:

```markdown
:::{note}
To change several lines together, click the blue **+** beside the first line and drag down to the last one.
:::

:::{div}
:class: steps
3. In the comment box that opens, click **Insert a suggestion**. GitHub copies the line into the box. Change the text so that it reads as you want it.
4. **Start a review.** Click **Start a review**. Your comment is now pending: only you can see it until you submit the review.
:::
```

### Tables

A pipe table or a `{list-table}` sits in a frame, with its header row in
muted capitals on the surface colour; code and keys in it keep their own case.
A table wider than the column scrolls sideways inside its frame; while it
does, the frame is a region named "Scrollable table" that a keyboard can reach
and scroll.

```markdown
| What | Where | Use it for |
| --- | --- | --- |
| English lectures (upstream) | `QuantEcon/lecture-python-programming`, `QuantEcon/lecture-python-intro` | Issues about errors in the English. See [Errors in the English](https://quantecon.github.io/project-translation/errors-in-the-english.html). |
| Python Programming editions (downstream) | `QuantEcon/lecture-python-programming.ja`, `QuantEcon/lecture-python-programming.zh-cn` | Review pull requests and follow-up issues. |
| action-translation | `QuantEcon/action-translation` | The engine. Glossary reviews, and some questions about terms, happen here. |
| Glossaries | `glossary/fa.json`, `glossary/ml.json` | One file per language, with the terms the engine uses. |
```

A table with a title has its caption above the frame:

````markdown
```{list-table} The sections of a review pull request's description
:header-rows: 1
:label: tbl-pr-sections

* - Section
  - What it holds
  - What you do
* - For the reviewer
  - What we ask of you in this round
  - Read it first.
* - New since the last draft
  - What the last review changed in the engine, and where those changes show in this lecture
  - Check that those lines read well.
* - Provenance
  - Technical details of how the draft was made
  - Skip it.
* - Left as generated for you to call
  - Lines we were unsure of, left as the engine wrote them
  - Decide each one.
```
````

On a phone, below 600px wide, a column of text keeps at least 9em, its
padding included, rather than narrowing to its longest word. A table with
three such columns, as in the list table above, scrolls in its frame on any
phone. Two still sit side by side in the text from a 308px window, and inside
a step, a callout or a card from 354px. A column of numbers, dates, keys, code
or a word or two keeps its own width, as the code column of the first table
does. A cell counts as text when it has more than ten letters outside its
code, keys and maths, a Chinese, Japanese or Korean character counting as
two. From 600px wide there is no minimum: a column of code can take much of
the width there, and a minimum would make a table that fits scroll. So from
600px a wide table can again narrow its text columns towards their longest
word.

### Definition lists

Each term is bold, and its definition follows it with no indent:

```markdown
Meaning
: The draft says something different from the English.

Term
: A term is wrong, differs from the glossary, or is written in two ways.
```

### Code

A fenced code block or a `{code-block}` sits in a frame on the code
background, in IBM Plex Mono, with syntax colours. `:filename:` adds a bar
with the file's name, `:linenos:` numbers the lines, `:emphasize-lines:` tints
those lines, and `:caption:` adds a caption under the block. The copy button,
and `:visibility:` `hide` and `remove`, work as in stock MyST. In the body of
a page a code block stands 1.5rem from the text above and below it, a little
more than the space between other blocks.

````markdown
```{code-block} python
:filename: lectures/python_by_example.md
:linenos:
:emphasize-lines: 2
:caption: A code cell with its comment translated into Japanese.
import numpy as np
# 200 個の乱数を生成する
x = np.random.standard_normal(200)
```
````

The syntax colours take from the shared code palette ([#330]) which kinds of
token are coloured and which are set bold, in IBM Plex Mono's 500 weight, and
draw them in the manual's tokens: keywords, literals and built-ins in green
(`--qm-code-keyword`), strings in a blue of the accent's hue
(`--qm-code-string`), numbers and types in the caution amber, function and
class names in `--qm-accent-strong`, and comments and decorators in
`--qm-muted`. A kind the palette does not colour is drawn as the code is.
Each colour is 4.5:1 or more on the code background and on an emphasised
line, in both modes.

Weight and style keep tokens apart where colour alone would not. Keywords,
literals and built-ins are in the 500 weight, so they stand apart from
numbers for a reader who cannot tell the green from the amber. Comments are
italic, so they stand apart from strings and from the line numbers, which
share their grey. The theme ships no italic Plex Mono, so the browser slants
the upright face. A diff's added and removed lines keep their `+` and `-`.

Inline code has a border and the code background, and a long path in it
breaks onto the next line rather than widen the page. Inside a link it takes
the link's colour.

### Cell outputs

A code cell's outputs are drawn under its code. A notebook (`.ipynb`) shows
the outputs it was saved with, and `myst build --execute` runs a manual's
code cells, in notebooks and in `{code-cell}` blocks, and shows what they
print. The fixture's `elements/outputs.ipynb` is a notebook saved with one
output of each kind below.

Each output is in a frame of its own, 0.5rem under its code: on the page's
background, with the rule a table's frame has, or, for what a cell printed
on its error stream (a warning) and for a traceback, on the caution tint, as
the warning callouts are. An output wider than the column scrolls sideways
in its frame, and the page does not.

- **Text**: a result shown as plain text, what a cell printed, and a
  traceback, in IBM Plex Mono at a code block's size, each line on one line.
  Colours in printed text and in a traceback (ANSI escape codes) are the
  manual's tokens: red and yellow the caution amber, green the keyword green,
  blue and magenta `--qm-accent-strong`, cyan the string blue, and white and
  grey `--qm-muted`, each 4.5:1 or more on its frame.
- **Images**: a PNG, JPEG, GIF or BMP image, and an SVG, each as an `<img>`
  scaled down to the column, never up, in its own colours, and on white in
  dark mode ([Images in dark mode](#images-in-dark-mode)). An SVG drawn as
  an image runs no script and loads nothing.
- **HTML**, such as a pandas DataFrame, sanitised on the server (below), in
  the text face at the small size. A table's cells are right-aligned, as
  JupyterLab sets them, its header row and index are bold, its header row is
  on the surface colour, and its rules are the page's.
- **Plotly charts**, the width of the column at the figure's own height, in
  its own colours, drawn with plotly.js 4 from the site's own files, which
  a page loads only when it has a chart. Both ways a notebook saves a chart
  are drawn: `fig.show()` saves Plotly's own output
  (`application/vnd.plotly.v1+json`), and `fig.show(renderer="notebook_connected")`
  saves HTML whose scripts would load plotly.js from cdn.plot.ly and MathJax
  from cdnjs.cloudflare.com. The theme reads the figure from that HTML and
  draws it without them. A geographic chart's land, coasts and borders are
  plotly.js's topojson files, which the theme serves at `plotly-topojson/`
  under the site's base URL, where plotly.js would fetch them from
  cdn.plot.ly. A map is framed as the figure's own view and scope say, as
  plotly.js 2 and 3 frame it, not zoomed to its data as plotly.js 4 would by
  default: the theme sets `fitbounds: false` as each geographic subplot's
  default, and a figure that sets its own `fitbounds` keeps it. The chart's
  mode bar has no button that sends the chart to Plotly's servers
  (`showSendToCloud`), which plotly.js 4 shows by default, unless the figure
  asks for one. What a figure names by URL loads from that site: an image in
  its layout (`layout.images[].source`), a geographic chart's GeoJSON given
  as a URL (the `geojson` of a `choropleth` or `scattergeo` trace), and a
  tile map's tiles. A chart is drawn by script, so without scripts its frame
  is empty. A chart with a title is an image named by its title.
- Any other kind of output, such as Markdown, LaTeX, JSON or a widget, is
  drawn as its plain text, when it has one.

An image's alt text is the output's plain text. Python's default repr of an
object, one line in angle brackets such as matplotlib's `<Figure size
800x300 with 1 Axes>`, describes no image, so it gives none: the image's alt
text is empty. HTML that shows nothing once sanitised, as a chart drawn by a
library's own script (Altair, Bokeh) does, is drawn as its plain text
instead, such as Altair's `alt.Chart(...)`, and is left out when it has none,
or only such a repr, as Plotly's output that loads plotly.js has.

The page loader prepares every output on the server, so a page draws its
outputs without scripts:

- **What mystmd stored in files.** mystmd moves an output's content over
  25,000 characters into a file of the site. The loader reads what the page
  draws from the content server and puts it in the page: an HTML output or a
  Plotly figure up to 16 MiB, a stream, a traceback or plain text up to
  1 MiB. An image stays a file, which the page shows. A longer stream or traceback is left
  to `@myst-theme/jupyter`, which fetches it in the browser and shows
  "Fetching long content…" until then; a longer HTML output or figure, or
  one the loader cannot read, is drawn as its plain text, if it has any.
  Plotly's output that loads plotly.js, as `fig.show(renderer="notebook")`
  writes, holds all of plotly.js, 4.6 MB: the loader reads and drops it, and
  a reader never downloads it.
- **Only what is drawn is kept.** An output's other content, stored in a
  file or not, is neither read nor put in the page: its Markdown or LaTeX
  beside its plain text, say, or the HTML, with its scripts and a second
  copy of the figure, that Plotly's default renderer in a notebook
  (`plotly_mimetype+notebook`) writes beside its own output. An HTML output or a Plotly figure is put in the page only
  as what the loader prepares from it: the sanitised HTML, or the figure.
- **HTML is sanitised** with sanitize-html, the library JupyterLab sanitises
  an untrusted notebook's HTML with, to an allowlist of elements, attributes,
  URL schemes and styles at least as strict as JupyterLab's
  ([`app/outputHtml.server.ts`](./app/outputHtml.server.ts)), then written
  out afresh, every element closed and every attribute quoted, so nothing in
  an output reaches the page around it.
  - **Removed:** every `script`, `style`, `link`, `meta`, `base`, `iframe`,
    `frame`, `object`, `embed`, `svg` and `math` element, and every form
    control; every `on*` attribute, `srcdoc`, `id`, and `name` but a map's;
    every URL but an http, https, mailto or relative one, so every
    `javascript:` URL, and a `data:` URL but an image's own `data:image/`;
    and every style declaration that calls a function other than a colour,
    gradient, transform or `calc()`-like one (so every `url()` and
    `var()`), has an escape, a comment or an `@`, or makes an element
    `position: fixed` or `sticky`. A link that opens a new tab has
    `rel="noopener noreferrer"`.
  - **What still loads:** an image, audio or video that an output's HTML
    names by an http or https URL, such as `Image(url=…)` writes, loads from
    that site, as an image named in a page's text does; so does what a
    Plotly figure names by URL (above): an image in its layout, a
    geographic chart's GeoJSON, and a tile map's tiles. An embedded page,
    such as `YouTubeVideo`, `IFrame` or a folium map writes, is an `iframe`,
    and is removed with its text kept.
  - The HTML's frame contains its paint, so an element that one of the
    page's own classes makes `position: fixed`, or a style makes
    `position: absolute`, stays inside the frame, on the page and in a
    cross-reference's preview alike.

`@myst-theme/jupyter`'s renderers, as in the lecture and book themes, draw
streams, tracebacks and plain text. The theme draws images, HTML and Plotly
charts itself, because the shared renderers draw HTML, SVG and Plotly in the
browser with thebe-core, which runs an output's scripts and loads MathJax
from cdnjs.cloudflare.com for every HTML or SVG output. So nothing an output
draws asks another site for anything, but for the images, audio and video
an output's HTML names by URL, the images and GeoJSON a Plotly figure names
by URL, and a tile map's tiles
([What the theme does not do](#what-the-theme-does-not-do)).

A notebook's cells are drawn into the page as a Markdown page's blocks are,
so a notebook is spaced as any other page, and a block after a heading that
ends one cell stands as close to it as on any page. A cell's id, which every
cell of a notebook has and a labelled code cell does, is kept on an empty
anchor before its blocks.

### Keys

`{kbd}` draws a key in the mono face, on the surface colour, with a heavier
bottom border:

```markdown
To insert a suggestion from the keyboard, press {kbd}`Ctrl`+{kbd}`G`, or {kbd}`Command`+{kbd}`G` on a Mac.
```

### Quotations

A block quote has a rule at its start and muted text, and a thematic break
(`---`) is a plain rule.

```markdown
> Review complete. \@mmcky, this is ready to merge.
>
> I left two questions as comments, on lines 48 and 112.
```

An `{epigraph}`'s quotation is drawn as a block quote is. A last paragraph
that starts with `--` is its attribution, set under it at the right, in small
muted text:

```markdown
:::{epigraph}
QuantEcon writes its lecture series in English and publishes them in other languages too.

-- From [Translating QuantEcon lectures](../index.md), this manual's first page
:::
```

### Diagrams

Draw a diagram as an SVG file, with the `d-*` classes below in place of
colours, and put it in a figure with the class `diagram`. Give the figure the
SVG's `aria-label` as its `:alt:`. The theme draws the SVG into the page, in a
frame, so it takes the page's colours in both modes and follows the toggle.
The SVG is in the page's HTML, so this works without scripts too.

```markdown
:::{figure} ../diagrams/parts.svg
:class: diagram
:label: fig-diagram-parts
:alt: The parts of a diagram. A shaded band groups three steps: someone else's step, your step and a step not settled yet, joined by a flow and by a dashed flow. Below the band, a command in a node is joined by a plain edge to a second node, which a flow with a point on it joins to a third.

Every class a diagram is drawn with. The shaded step is yours; the dashed one is not settled yet.
:::
```

| Class | Draws |
| --- | --- |
| `d-node` | a step someone else takes |
| `d-node-accent` | a step that is yours |
| `d-node-quiet` | a step that is not settled yet, often with a dashed outline |
| `d-band`, `d-band-label` | a shaded area that groups steps, and its label in capitals |
| `d-label`, `d-sub`, `d-mono` | a step's name, the line under it, and code |
| `d-flow`, `d-flow-dash`, `d-flow-label` | the path the work follows, a path taken only sometimes, and their label |
| `d-edge`, `d-edge-label` | a plain connection, and its label |
| `d-arrow`, `d-arrow-accent` | an edge's and a flow's arrowheads, in a `<marker>` |
| `d-dot`, `d-num` | a point on a path, and a step's number |

Part of `parts.svg`, the diagram above:

```svg
<defs>
<marker id="parts-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="d-arrow"/></marker>
<marker id="parts-arrow-accent" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="d-arrow-accent"/></marker>
</defs>

<rect x="8" y="8" width="704" height="138" rx="12" class="d-band"/>
<text x="28" y="34" class="d-band-label">A BAND</text>

<line x1="228" y1="82" x2="256" y2="82" class="d-flow" marker-end="url(#parts-arrow-accent)"/>
<line x1="460" y1="82" x2="488" y2="82" class="d-flow-dash" marker-end="url(#parts-arrow-accent)"/>

<rect x="28" y="50" width="200" height="64" rx="10" class="d-node"/>
<circle cx="50" cy="73" r="11" class="d-node-accent"/><text x="50" y="77" text-anchor="middle" class="d-num">1</text>
<text x="70" y="78" class="d-label">Someone else's</text>
<text x="70" y="98" class="d-sub">d-node</text>
```

A diagram is drawn into the page when its SVG file:

- is one of the manual's own files, not a URL;
- is no larger than 256 KiB;
- is well-formed SVG markup (an export whose doctype declares an entity is
  not);
- has no `<style>` element, whose rules would reach the whole page.

Any other diagram is shown as an ordinary image, in the colours it was drawn
in and on white in dark mode, inside the same frame, and the build logs one
warning for it, such as
`The diagram diagrams/x.svg is shown as an image: it is larger than 256 KiB.`
A link preview of another project's page, which the browser fetches from that
project's site, shows its diagrams as images too: their markup has not been
through this site's checks. An image in a diagram figure's caption or legend
is an ordinary image.

Before drawing a diagram, the theme keeps only the SVG elements and attributes
it knows. Scripts, event handlers, `<foreignObject>`, animation, links out of
the file and a link's `ping`, and CSS that could load a file, in `style` or in
a presentation attribute, are removed, and so are the root `<svg>`'s own
`style` and `class`, so a diagram cannot place itself over the page. Every
`id` in the SVG, and every reference to one (`url(#…)`, `href="#…"`, the
`aria-*` id lists), percent-encoded or not, gets a prefix of its own each time
the diagram is drawn, so two diagrams on a page, one diagram drawn twice, or a
diagram and its link preview never share an id.

The SVG keeps its own accessible name: an `aria-label`, an `aria-labelledby`
that points at text in the file, or a `<title>` of its own. Without one, the
figure's `:alt:` becomes its `aria-label`; an `aria-label` or
`aria-labelledby` that names nothing is dropped first. The SVG keeps its own
`role`, and without one gets `role="img"`, unless it holds a link or an
element with a `tabindex`: an image's content is hidden from assistive
technology. A file with a `width` and `height` but no `viewBox` gets one, so
it scales. A diagram fills the column and is at least 600px wide: on a narrow
screen it scrolls inside its frame, which is then a region named "Scrollable
diagram". `:width:` and `:align:` are ignored. A figure without the class
`diagram` is an ordinary image.

### Images in dark mode

In dark mode an image sits on white, as figures are drawn for a white page: a
figure's, an `{image}`'s and a code cell's plot. Authors need do nothing. The
class `dark-light`, on the figure, the image or the code cell, takes the white
away, for a figure drawn to be read on both pages. The rule is the lecture and
book themes' too, and [Images](../../docs/dark-mode.md#images) in the shared
guide says when to use the class and how to write it. A diagram drawn into the
page is not an image: it takes the page's colours.

### The home page's cards

The start-here list is a `{grid}` of `{card}`s with the class `path`:

```markdown
::::{grid} 1 2 2 2
:class: path
:::{card} How an edition is built
:link: how-it-works.md
The two phases of an edition, and why your review matters.
:::
:::{card} Access and set-up
:link: getting-started.md
Your GitHub account, the invitation and where to find your work.
:::
:::{card} How a review round works
:link: review-round.md
One lecture, from draft to merge to the next draft.
:::
:::{card} Reviewing on GitHub
:link: reviewing-on-github.md
How to suggest changes and approve, step by step.
:::
::::
```

- A `path` grid is drawn as an ordered list, and each card is labelled "Step
  1", "Step 2" and so on in the accent. The labels are drawn by the
  stylesheet and hidden from screen readers, which announce the list's length
  and each card's place in it instead.
- Only a grid's class makes a path: a card with the class `path` of its own is
  an ordinary card, and so are the cards of a grid inside a step.
- A card's `:link:` makes the whole card one link: to a page of the manual, in
  place, or to a URL or a file, in a new tab. A card that opens in a new tab
  has an arrow after its title, and "(opens in a new tab)", hidden on screen,
  at the end of its link's name.
- A grid's four numbers are its columns below 768px, from 768px, from 1024px
  and from 1280px.

Every other card is drawn as the home page's language cards are: the title
large, a line of bold text alone as a second name, and the rest of the text
small and muted. A linked card takes the accent border and a shadow on hover.
A card's header (`^^^` or `:header:`) and footer (`+++` or `:footer:`) are
bands on the surface colour, read with the rest of a linked card. A card
outside a grid stands apart from the blocks around it, in a list, a callout,
a tab, a dropdown or a div too; `elements/cards.md` has each of these. The
fixture's home page puts five of these cards in a `::::{grid} 2 2 3 5`; this
is one:

```markdown
:::{card} 日本語
:link: https://quantecon.github.io/project-translation/languages/ja.html
**Japanese**

Initial translation, starting
:::
```

### What's changed

A manual that changes while readers use it can keep a page of dated changes,
newest first, as the fixture's `changes.md` does. It is an ordinary page,
dated in its frontmatter (shown under [Page frontmatter](#page-frontmatter)),
with a `##` section for each date and a bullet with a bold lead for each
change. Label each section with its date, so that its id is stable: without a
label, mystmd makes the id `id-2026-10-14` from the heading.

```markdown
(changes-2026-10-14)=
## 2026-10-14

- **Malayalam: the ഇത് lead-in.** The editor has settled this open question. A ഇത് at the end of the lead-in to a bullet list is now left out by default, with exceptions allowed. See [Malayalam](https://quantecon.github.io/project-translation/languages/ml.html#register-and-style).
```

The fixture's footer links to the page ([Template part](#template-part)).

### A section in development

The `noindex` option keeps a section out of search engines while it is in
development:

```yaml
# myst.yml
site:
  options:
    folders: true
    noindex: [drafts/, /guides/new/]
```

- A page at or below a listed path is left out of `sitemap.xml` and carries
  this tag: `<meta name="robots" content="noindex">`. It stays in the
  contents, the previous and next links, link previews and the manual's own
  search: only search engines are asked to leave it out. The tag goes by the
  page's own path, so the page carries it at every address `myst start`
  serves it at.
- A path is the one in the page's URL, matched by whole segments and by case:
  `drafts` covers `/drafts/` and `/drafts/intro/`, but not `/drafts-old/` or
  `/Drafts/`. Leading and trailing slashes make no difference, and `/` covers
  every page, the index included. One path can be given without a list.
- A page's path is matched as it is below the site's base URL. A path in
  `noindex` may also be written with the base URL in front, as the address bar
  shows it: the base is taken off only where another segment follows it. So
  with `BASE_URL=/manual`, `/manual/drafts/` means `drafts/`, `/manual/` means
  the site's own `manual/` folder and every page in it, and `/` means the
  whole site.
- A page's URL is under its folder only with `folders: true`. Without it,
  `drafts/intro.md` is served at `/intro/`, and `drafts/` matches nothing.
  mystmd writes URLs in lower case and drops leading numbers from file names,
  so write the path as the URL has it.
- `robots.txt` is unchanged. A `Disallow` there would stop search engines
  fetching the page, so they would never see its `noindex`.

If the whole manual is still being written, list `/` in `noindex`. Every page
is then kept out of search engines, and an "In development" chip appears next
to the manual's name in the header (below 900px wide, at the top of each page
instead). The chip has no setting of its own: to remove it, take `/` out of
`noindex`. Listing only some sections, such as `drafts/`, keeps those pages
out of search engines without showing the chip.

## What the theme does not do

Each of these is settled for now, and recorded in the pull request or issue
named.

- **Repository or issue buttons.** The only link into the manual's source is
  [Edit this page](#the-edit-this-page-link) ([#334]).
- **Auto on a site with a fixed default.** Unless `default_color_scheme` is
  `system`, the toggle switches between Light and Dark only: Auto is saved as
  no choice, so the next page would open in the site's light or dark default
  rather than follow the operating system. A manual that wants Auto sets
  `system` ([#389]).
- **Marking text in another language.** The theme does not mark a second
  language within a page, and waits for native support in mystmd: stock
  MyST's `{span}` takes no `lang` or `dir`, and the theme sets no fonts for
  other scripts, so text in them is drawn in the reader's system fonts
  ([#329], [#333]).
- **Exercise, solution and proof blocks** in the callouts' style: they keep
  stock MyST's look, as decided ([#347]).
- **A dark-mode file for a diagram** that cannot be drawn into the page: it is
  shown as a plain image, in its own colours, and on white in dark mode
  ([#354]). Nor is there one for any other figure
  ([Images in dark mode](#images-in-dark-mode)).
- **Dates from `myst.yml` or from git history.** A `date` set for the whole
  project is not shown on pages, and dates from git history need a build step
  that writes each page's `date` ([#356]).
- **Margin notes.** There is no margin column, so `{margin}` content sits in
  the text ([#338]).
- **A logo in the header.** The header shows the manual icon and the
  manual's name on every manual; a site's `logo` goes at the foot of the
  contents instead ([A logo at the foot of the contents](#a-logo-at-the-foot-of-the-contents)).
  The footer's credit always shows QuantEcon's logo ([#338], [#411],
  [#413]).
- **Running code in the page.** There is no Thebe, Binder or JupyterLite: a
  manual shows its outputs as they were saved, or as `myst build --execute`
  made them, with no run buttons, whatever `project.thebe` says ([#415]).
- **An output's scripts.** HTML in an output is sanitised, as JupyterLab
  sanitises an untrusted notebook's, so no script in it runs: a widget, or a
  chart drawn by a library's own script (Altair, Bokeh), is drawn as its
  plain text, if it has any. A Plotly chart is drawn by the theme instead
  ([Cell outputs](#cell-outputs)). Markdown and LaTeX outputs are drawn as
  their plain text ([#415]).
- **Embedded pages in an output.** An `iframe`, as `YouTubeVideo`, `IFrame`
  and a folium map write, is removed ([#415]).
- **A tile map without other sites.** A Plotly map drawn on tiles
  (`scattermap`, `densitymap`, `choroplethmap`) loads its style and tiles
  from Carto, OpenStreetMap or another tile server, which cannot be served
  from the site. A geographic chart (`scattergeo`, `choropleth`) needs
  nothing from another site, unless its `geojson` is a URL ([#415]).
- **Maps on Mapbox.** plotly.js 4 no longer draws `scattermapbox`,
  `densitymapbox` or `choroplethmapbox`, which plotly.js 2.35 deprecated in
  favour of the tile maps above. A chart with one of them is not drawn: its
  frame says
  "This chart could not be drawn." A notebook draws it again once its figure
  uses `scattermap`, `densitymap` or `choroplethmap`
  (`px.scatter_map` and the like in Plotly Express) ([#469]).
- **Remote images in an output.** An image, audio or video an output's HTML
  names by URL, or an image a Plotly figure's layout names by URL
  (`layout.images[].source`), loads from the site that serves it, as an
  image named in a page's text does ([#415]).
- **Long stored text without scripts.** A stream or traceback over 1 MiB is
  fetched in the browser, so it needs scripts; an HTML output or Plotly
  figure over 16 MiB is drawn as its plain text ([#415]).
- **One project per site.** The theme is for one manual per site, one
  `project:` in `myst.yml`. The contents, the previous and next links and the
  header's name come from the site's first project, so a `myst.yml` with
  several projects shows only the first ([#334]).

## Design tokens

Every colour and both font stacks are `--qm-*` custom properties in
[`styles/tokens.css`](./styles/tokens.css), and so are the type scale of the
text and headings and the measures in the second table below. No other
stylesheet writes a colour or a font stack of its own. Smaller sizes (labels,
the eyebrow, a diagram's text), the home page's title and the layout's widths
(the 1440px page, the rail and outline columns, the home page's 46rem header,
a diagram's 600px minimum, a table's 9em text columns) are set in the
stylesheet that draws them. The light values are on `:root` and the dark ones
on `:root.dark`, the class the shared `Document` puts on `<html>` before the
first paint. With no class, as with scripts off, the light values apply.
Stock MyST's `--myst-color-*` properties point at the tokens, so stock
components and the shared search follow both modes. There are two exceptions.
QuantEcon's logo in the footer's credit has four colours, the brand's, the
same in both modes, so they are the SVG's own fills, in
the shared [`packages/common/logo.ts`](../../packages/common/logo.ts),
rather than tokens. The white behind an image in dark mode is the lecture and
book themes' too, so it is set, with the corners and the padding, in the
shared [`packages/common/styles/figures.css`](../../packages/common/styles/figures.css).
A site's own logo, at the
foot of the contents, is an image in its own colours, and so is the theme's
favicon, whose tile is the light `--qm-accent` in both modes, as a browser's
tab bar is light or dark whatever the page's scheme.

`tests/unit/readme.test.mjs` checks every value below against
`styles/tokens.css`, and that no other stylesheet writes a colour or a font
stack.

| Token | What it colours | Light | Dark |
| ----- | --------------- | ----- | ---- |
| `--qm-bg` | the page, cards, a diagram's nodes, the contents drawer and the band behind a site's logo at their foot, a cell output's frame | `#fbfcfd` | `#0e141a` |
| `--qm-surface` | tip, see-also and titled callouts, table headers (an output's too), keys, the diagram frame, card headers and footers, a contents group's title row under the pointer | `#f1f4f7` | `#151d25` |
| `--qm-surface-2` | a diagram's bands and quiet nodes | `#e5eaef` | `#1d2731` |
| `--qm-fg` | text, headings, callout titles, a diagram's labels, interpolations in code (an f-string's `{x}`), a cell output's text and its ANSI black, the rail's and the outline's scrollbar under the pointer | `#16202a` | `#e3e9ef` |
| `--qm-muted` | the lede, the page date, the outline, the page bar's group, captions, table headers, quotes, line numbers, a card's text, comments and decorators in code, ANSI white and grey in a cell output, the rail's and the outline's scrollbar, the footer, its credit's wordmark, the middot and "Made with MyST" | `#55616f` | `#9ba8b5` |
| `--qm-rule` | borders and rules: the header, the page bar, tables, code, cell outputs, cards, a diagram's nodes, the rule above a site's logo in the contents | `#d8dfe6` | `#28333e` |
| `--qm-accent` | links, the focus ring, the eyebrow, a card's step label, a diagram's flows, the header's manual icon | `#0072bc` | `#5dabde` |
| `--qm-accent-strong` | hovered links, the current page and outline entry, a note's label, step numbers, function and class names, tags and headings in code, ANSI blue and magenta in a cell output | `#004979` | `#8fc7ec` |
| `--qm-accent-soft` | note and important callouts, the current page, step markers, selected text, a diagram's own nodes | `#ecf4f9` | `#0f2838` |
| `--qm-accent-rule` | the border of a note callout and of a step marker | `#97bed9` | `#38576e` |
| `--qm-caution` | a rule callout's title and the warning callouts' labels; numbers, types, variables and a diff's removed lines in code; ANSI red and yellow in a cell output | `#7a4a00` | `#f0c06a` |
| `--qm-caution-soft` | rule and warning callouts, a cell's warnings (its error stream) and traceback | `#fcf1da` | `#2a2211` |
| `--qm-caution-rule` | the border of rule and warning callouts, and of a cell's warnings and traceback | `#e0ad55` | `#7a5f27` |
| `--qm-code-bg` | code blocks and inline code | `#eef2f6` | `#17212b` |
| `--qm-code-keyword` | keywords, literals and built-ins in code, a diff's added lines, and ANSI green in a cell output | `#007020` | `#74c88c` |
| `--qm-code-string` | strings, attributes and regular expressions in code, and ANSI cyan in a cell output | `#366687` | `#74a6c8` |
| `--qm-header-bg` | the header and the page bar, over the page as it scrolls | `rgb(251 252 253 / 0.9)` | `rgb(14 20 26 / 0.88)` |
| `--qm-shadow` | a linked card under the pointer | `0 1px 2px rgb(16 32 42 / 0.06), 0 6px 20px rgb(16 32 42 / 0.07)` | `0 1px 2px rgb(0 0 0 / 0.4), 0 6px 20px rgb(0 0 0 / 0.35)` |

The faces, type steps and measures are the same in both modes:

| Token | What it sets | Value |
| ----- | ------------ | ----- |
| `--qm-font-body` | text | `'Atkinson Hyperlegible Next', system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', 'Helvetica Neue', Arial, sans-serif` |
| `--qm-font-mono` | code, keys | `'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` |
| `--qm-step--1` | small text (14px): the page date, captions, the outline, the footer, a card's text | `0.875rem` |
| `--qm-step-0` | body text (17px) | `1.0625rem` |
| `--qm-step-1` | the lede and `###` headings (20px) | `1.25rem` |
| `--qm-step-2` | `##` headings (24px) | `1.5rem` |
| `--qm-step-3` | the page title (34px) | `2.125rem` |
| `--qm-measure` | the width of the text | `70ch` |
| `--qm-header-h` | the header's height | `3.5rem` |
| `--qm-page-bar-h` | the page bar's height, its rule included | `2.25rem` |
| `--qm-radius` | the corners of callouts, tables, code, cell outputs, cards and diagram frames | `10px` |
| `--qm-gutter` | the space at the sides of the header, the page and the footer | `16px` |

## Accessibility

- **Contrast.** `tests/unit/contrast.test.mjs` computes WCAG 2 contrast from
  `styles/tokens.css`, in both modes, for every pair the theme draws: text
  and links at 4.5:1 or more (WCAG 1.4.3), and the lines and marks a reader
  must see (the focus ring, a diagram's flows, arrowheads and points, the
  rail's and the outline's scrollbar, and the header's manual icon) at 3:1
  or more (WCAG 1.4.11). The pairs
  include each callout's label, title and links, each block's text, each
  syntax colour on the code background and on an emphasised line, each card's
  text, each diagram class on everything it is drawn on, each cell output's
  text and ANSI colour on its frame, the wordmark in the
  footer's credit, and the page bar's and the header's words on the header's
  background, which lets the page show through: over the page, and over the
  text colour, the furthest from the page of anything that can scroll under
  it. Borders that only frame (`--qm-rule`,
  `--qm-accent-rule`, `--qm-caution-rule`) are decorative and not tested, nor
  are the bars of QuantEcon's logo in the footer's credit, which are the
  brand's colours and name nothing that text does not, nor a site's own logo,
  an image in its own colours.
- **Keyboard.** A skip link to the text comes first. Focus shows the accent
  ring. The contents drawer closes on Escape and gives focus back to its
  button, without moving the page. A heading or callout reached by a link
  stops below the header and the page bar, and a link in the text that takes
  focus is scrolled out from under the bar. A table, code block, diagram or
  cell output that scrolls is a named region in the tab order. A site's logo at the foot
  of the contents never hides the entry with focus (WCAG 2.4.11): the
  contents scroll it clear of the logo.
- **Screen readers.** A callout's label is real text. A step list and the
  start-here cards are lists, with each item's place in them, in WebKit too.
  A link that opens a new tab says so in its name: a toc `url:` entry, the
  edit link, a card, the footer's credits, whose names are "A theme by
  QuantEcon (opens in a new tab)" and "Made with MyST (opens in a new tab)",
  and a site's logo with a `logo_url`. The
  header's manual icon is hidden from assistive technology, as the link's
  text names the manual, and so is the credit's logo, as its link's name
  says "QuantEcon". A site's logo has its `logo_alt` as alt text, or is
  decorative without it.
  A diagram keeps its SVG's own name (an `aria-label`, an `aria-labelledby`
  or a `<title>`), or takes the figure's `:alt:`. An image in a cell's
  outputs has the output's plain text as its alt text, or none when that is
  only Python's repr of the object, as matplotlib's `<Figure size …>` is.
  A Plotly chart with a title is an image named by it. A formula keeps KaTeX's
  MathML copy for screen readers, clipped rather than hidden. The page bar
  repeats the page header's group and title, so it is hidden from assistive
  technology (`aria-hidden`), and it holds nothing to click or focus.
- **Without scripts**, diagrams are still drawn in the page's colours, the
  page date and the "In development" chip are in the page, the contents'
  groups still open and close from their titles, and below 900px the contents
  follow the text, with a site's logo at their foot. The page bar never
  shows, and a heading reached by a link stops below the header alone. A
  cell's outputs are in the page, all but a Plotly chart, whose frame is
  empty, and a stream or traceback over 1 MiB, which the browser fetches.
- **Motion.** The contents drawer slides, a group's chevron turns and the
  page bar fades, each in 0.2s or less, and none of them moves under
  `prefers-reduced-motion`.

## Fonts

Two text faces ship with the theme, self-hosted, Latin and Latin Extended only:

- **Atkinson Hyperlegible Next**, variable from weight 200 to 800, upright and
  italic, for text;
- **IBM Plex Mono**, weights 400 and 500, for code.

The `woff2` files are in [`styles/fonts`](./styles/fonts) and their
`@font-face` rules in [`styles/fonts.css`](./styles/fonts.css). Both are under
the SIL Open Font License. The licences are in [`public/fonts`](./public/fonts)
and ship in the bundle; a site serves them at
`fonts/OFL-atkinsonhyperlegiblenext.txt` and `fonts/OFL-ibmplexmono.txt`,
under its base URL.

Maths is set by KaTeX, in its own faces. The theme takes KaTeX's stylesheet
and fonts from the shared package (`packages/common/katex.ts`, the same for
every theme), and serves them from the site's own `_assets/`. A page loads
only the KaTeX faces its formulas use, and a page without maths loads no
KaTeX font file. (One small face, under the build's 4 KiB limit for inlining,
travels inside the stylesheet every page loads.)
No other font ships, and no page requests a font or a stylesheet from another
site.

## Development

```sh
npm ci                                    # at the repository root
make build-manual                         # → .deploy/quantecon-theme-manual
npm run compile -w themes/manual
npm run test:unit -w themes/manual
export THEME_TEMPLATE="$PWD/.deploy/quantecon-theme-manual"
npm run test:smoke -w themes/manual
npm run test:e2e -w themes/manual
npm run test:release -w themes/manual     # the release workflow's steps, untagged
```

`make build-manual-zip` also writes `.deploy/quantecon-theme-manual.zip`, the
file a release will attach.

- **Unit tests** (`tests/unit`, on Node 24, which `.nvmrc` pins): the
  contents, the outline, the page bar, the title, the colour-scheme option,
  callouts, blocks, cards, dates, the edit URL, `noindex`, the diagram loader
  and the SVG sanitiser, cell outputs (`outputs.test.mjs`: which renderer
  draws each output, the HTML sanitiser against each way HTML can run a
  script or load another site, what the page loader reads and prepares, a
  Plotly figure read from its HTML, a chart's config and name, alt text, the
  outputs' ANSI colours, and the renderers, loaders and execution scope the
  theme registers), the maps `scripts/topojson.mjs` writes from plotly.js
  (`topojson.test.mjs`), the release dry run's plotly.js check
  (`plotly-bundle.test.mjs`), the
  font files, QuantEcon's logo and the fixture's
  copies of it, the manual icon and the favicon, the logo options, contrast,
  the syntax
  colours' rules and their order (`code-tokens.test.mjs`), the smoke check's
  own failure message, the release workflows' tag patterns, the jobs and
  steps of `release-manual.yml`, and this README.
  `readme.test.mjs` fails unless every option and part in `template.yml` has
  a row under [Site options](#site-options), every token in
  `styles/tokens.css` is in the tables above with its values, no other
  stylesheet writes a colour or a font stack, and every `markdown` or `svg`
  block here is in a file under `tests/fixture`. A `yaml`
  or `sh` block (a `myst.yml` setting, a command) is not fixture content and is
  not checked; a block with any other language, or none, fails the test.
- **The smoke check** (`tests/smoke.sh`, needs `myst` on `PATH`) serves the
  fixture with `myst start` from the built theme, checks its index page, and
  fails if mystmd reports an unknown directive or role, which keeps the
  fixture to stock MyST.
- **The Playwright tests** (`tests/e2e`, Chromium) serve the fixture seven
  ways (`tests/serve.sh`, `tests/e2e/sites.ts`): with `myst start`; as static
  exports with `default_color_scheme` set to `dark`, to `system` with
  `noindex: [/]`, and to a misspelt value with no project `date`, one page
  without its `subtitle` and one outside every toc group; as a static export
  for a base URL, served under it,
  with a `noindex` path written with the base URL in front; and with
  `folders: true` and `noindex`, both with `myst start` and as a static
  export. The fixture sets a logo, a dark logo, alt text and a link; the
  `system` export drops the dark logo and the link, the base URL's the alt
  text, and the misspelt one all four. They check the shell and the page bar
  at 390, 768 and 1280px and the header's brand at 360 and 600px, each
  element in both modes, the colour scheme, page dates, the edit link, the
  logo at the foot of the contents, a cell's outputs (the fixture's
  notebook), images in dark mode, the requests a page makes, links and the
  icon under a base URL, the favicon, and `noindex` and the chip. The
  `noindex` static export sets a `favicon` of its own, and the others none.
- **The release dry run** (`tests/release-dry-run.sh`, needs `myst` on
  `PATH`) runs the guard, build and zip steps of
  `.github/workflows/release-manual.yml` on the checkout, without a tag. It
  fails unless the workflow's two jobs have exactly the steps it expects, in
  order (`tests/release-workflow.mjs`). It checks that the guards fail a
  commit that is not on `main`, a wrong tag, and a changelog section that is
  missing or not dated; that the release notes have one line per entry; that
  the zip the publish step would attach matches `make build-manual-zip`'s
  byte for byte; that the zip's theme carries one plotly.js, the theme's own,
  and no maplibre-gl 4 or mapbox-gl (`tests/plotly-bundle.mjs`); and that the
  fixture builds with `myst build --html` from the zip at a release URL.

CI runs the first three in the `manual` job ("Manual theme"), and the dry run
in the `manual-release` job, on the runner the release builds on; both use the
current mystmd release. On a pull request that changes the manual theme or
code it shares, the preview builds the fixture, which has a page for each
element the theme styles, with the pull request's theme, at
`pr-preview/pr-<n>/manual-test/`.

[#329]: https://github.com/QuantEcon/quantecon-theme.mystmd/pull/329
[#333]: https://github.com/QuantEcon/quantecon-theme.mystmd/pull/333
[#334]: https://github.com/QuantEcon/quantecon-theme.mystmd/pull/334
[#338]: https://github.com/QuantEcon/quantecon-theme.mystmd/pull/338
[#347]: https://github.com/QuantEcon/quantecon-theme.mystmd/pull/347
[#354]: https://github.com/QuantEcon/quantecon-theme.mystmd/pull/354
[#356]: https://github.com/QuantEcon/quantecon-theme.mystmd/pull/356
[#330]: https://github.com/QuantEcon/quantecon-theme.mystmd/pull/330
[#341]: https://github.com/QuantEcon/quantecon-theme.mystmd/pull/341
[#389]: https://github.com/QuantEcon/quantecon-theme.mystmd/pull/389
[#411]: https://github.com/QuantEcon/quantecon-theme.mystmd/pull/411
[#413]: https://github.com/QuantEcon/quantecon-theme.mystmd/pull/413
[#415]: https://github.com/QuantEcon/quantecon-theme.mystmd/pull/415
[#469]: https://github.com/QuantEcon/quantecon-theme.mystmd/pull/469
