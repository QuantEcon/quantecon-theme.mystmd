---
# The old `site: { layout: contents }`. The template no longer declares the
# option, so mystmd drops the key with a warning and the theme never sees it:
# only the page with the slug `contents` is the contents page (tests/e2e:
# "contents").
site:
  layout: contents
title: Operators
description: Metric spaces and contractions.
---

## Metric spaces

Some text with a footnote.[^a]

```{prf:theorem} Banach
:label: thm-banach

A contraction on a complete metric space has a unique fixed point.
```

```{prf:proof}
Iterate.
```

```{prf:property}
:label: fact-one

Distances are symmetric.
```

```{margin}
A margin note.
```

## Lists

1. first
2. second

[^a]: The footnote.
