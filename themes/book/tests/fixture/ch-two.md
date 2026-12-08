---
title: Computation
---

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
