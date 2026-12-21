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

% Theorem environments whose body opens with something other than a
% paragraph, so their label takes a line of its own rather than running on as
% ch-one's theorem's does (tests/e2e: "house style"): an algorithm, its steps
% a numbered list with one nested in it, as the LaTeX converter writes one,
% and an assumption over a bulleted list.

```{prf:algorithm} Least of a list
:label: alg-least

1. set $m = +\infty$
2. for $i = 1, \ldots, n$:
   1. read $x_i$
   2. if $x_i < m$, set $m = x_i$
3. return $m$
```

```{prf:assumption}
:label: asm-space

- the space $(X, d)$ is complete;
- the map $T$ sends $X$ into itself.
```
