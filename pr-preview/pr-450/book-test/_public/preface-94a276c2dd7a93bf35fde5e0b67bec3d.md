---
title: Preface
---

:::{epigraph}
Relations are the fundamental fabric of reality.

-- Michele Coscia
:::

A preface, numbered in roman numerals on the contents page.

% A captioned code block keeps its caption's own alignment (tests/e2e: "house style").
```{code-block} python
:caption: Doubling a number, in Python.
:label: code-double

def double(x):
    return 2 * x
```

% Drawings black on a transparent ground, as a tikzcd diagram is, set outside
% a figure: a markdown image alone in its paragraph, whose <p> myst-to-react
% leaves out, and image directives. In dark mode each sits on white, as a
% figure's image does, in a cross-reference's card too (tests/e2e: "content
% images"), and each takes the text column under the paragraph before it,
% with a paragraph's space below it, a wide one scaled to the column, unless a
% `col-*` class places it (tests/e2e: "standalone images").

A commutative square, drawn black on a transparent ground and set as a bare image:

![A commutative square, drawn for a white page](square.svg)

A chain of maps wider than the text column, as an image directive:

```{image} chain.svg
:alt: A chain of maps, wider than the text column
:label: img-chain
```

The square again, after [the chain of maps](#img-chain), as an image directive with the class `col-margin`:

```{image} square.svg
:alt: The commutative square, in the margin
:class: col-margin
```
