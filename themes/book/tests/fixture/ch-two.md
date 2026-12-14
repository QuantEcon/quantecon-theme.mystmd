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

```{figure} flow.svg
:label: fig-flow

A network drawn as an SVG with a `viewBox` and no width or height, which fills the column.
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

% Every kind of token the book's grammars emit, each in its colour, with a
% string inside an interpolation, a type inside a doc tag and emphasised
% lines, which the book draws only in a block with line numbers
% (tests/e2e: "code tokens").

```{code-block} python
:linenos:
:emphasize-lines: 1-5
@cache
class Model(Base):
    def step(self, x=1.0):
        # TODO: vectorise
        unit = f"{self.units['x']}"
        return f"{x} is {None}" if x else True
```

```shell
#!/usr/bin/env bash
echo "$HOME" | grep -E '^/' && exit 0
```

```javascript
/** @param {string} s */
const ok = (s) => /^q(uant)?econ$/i.test(s);
```

```yaml
- name: "{{ title }}"
  tags: !!set {}
```

```latex
See \url{https://quantecon.org}.
```

```r
#' Doubles `x`: \code{fit(x)}
fit <- function(x) 2 * x
```

```text
A line of output too long for the text column, so its card grows into the room beside it.
```

A card gives no room to grow; maths too wide for it scrolls inside it:

```{card} A card
$$
x_1 + x_2 + x_3 + x_4 + x_5 + x_6 + x_7 + x_8 + x_9 + x_{10} + x_{11} + x_{12} + x_{13} + x_{14} + x_{15} + x_{16} + x_{17} + x_{18} = 1
$$
```

A table too wide for the text column grows the same way:

| $t$ | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|---|
| $x_t$ | 1.000000 | 0.500000 | 0.250000 | 0.125000 | 0.062500 | 0.031250 | 0.015625 | 0.007813 |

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

Double a number. For a row of eight, that is

$$
2 \begin{pmatrix} x_1 & x_2 & x_3 & x_4 & x_5 & x_6 & x_7 & x_8 \end{pmatrix}
= \begin{pmatrix} 2 x_1 & 2 x_2 & 2 x_3 & 2 x_4 & 2 x_5 & 2 x_6 & 2 x_7 & 2 x_8 \end{pmatrix}
$$
```

```{solution} ex-double
Multiply it by two.
```
