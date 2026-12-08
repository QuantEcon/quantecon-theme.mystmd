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
