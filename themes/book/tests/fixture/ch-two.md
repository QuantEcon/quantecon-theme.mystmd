---
title: Computation
---

% `no-rule` leaves out the epigraph's hairline (tests/e2e: "house style").
:::{epigraph}
:class: no-rule
The purpose of computing is insight, not numbers.

-- Richard Hamming
:::

```{figure} cover.png
:label: fig-cover
:width: 120px

The fixture's cover art, with a caption long enough to wrap onto a second line at the width of the page's measure.
```

```{list-table} Doubling a number
:label: tbl-double
:header-rows: 1

* - Language
  - Code
* - Python
  - `2 * x`
* - Julia
  - `2x`
```

## Code

```python
def f(x):
    return 2 * x  # double it
```

```julia
f(x) = 2x
```

See {prf:ref}`thm-banach`.

## Boxes

```{note}
A note.
```

```{tip}
A tip.
```

% A title that ends in its own punctuation (tests/e2e: "admonitions").
```{hint} Why does this matter?
A hint.
```

% A punctuated title inside an unpunctuated box (tests/e2e: "admonitions").
````{attention} An outer box
An outer box.

```{caution} Is the inner one asked?
An inner box.
```
````

```{important}
Something important.
```

```{seealso}
See also {ref}`sec-fixed`.
```

```{attention}
Attention.
```

```{caution}
Caution.
```

```{warning}
A warning.
```

```{danger}
Danger.
```

```{error}
An error.
```

```{admonition} Problem
A generic admonition with its own title.
```

```{note} Click to open
:class: dropdown

A collapsible note.
```

```{dropdown} A dropdown
Its body.
```

```{exercise}
:label: ex-double

Double a number.
```

```{solution} ex-double
Multiply it by two.
```
