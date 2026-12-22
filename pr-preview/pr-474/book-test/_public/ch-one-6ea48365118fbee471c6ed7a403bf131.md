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

(sec-metric)=
## Metric spaces

Some text with a footnote.[^a]

A contraction shrinks distances by a factor $\beta \in (0, 1)$ at each step.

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
A margin note. Maths too wide for it scrolls inside it, rather than
growing past the page's edge:

$$
x_1 + x_2 + x_3 + x_4 + x_5 + x_6 + x_7 + x_8 + x_9 + x_{10} = 1
$$
```

## Lists

1. first
2. second

A note can hold a list[^c] or end in code.[^d]

(sec-fixed)=
## Fixed points

Iteration converges geometrically {cite}`banach1922`, a result used
throughout dynamic programming {cite:p}`stokey1989,ljungqvist2018`.
{cite:t}`stokey1989` give the recursive case, and
{cite:author}`ljungqvist2018` {cite:year}`ljungqvist2018` apply it.[^b]

```{math}
:label: eq-contraction
d(Tx, Ty) \le \beta \, d(x, y)
```

A transition matrix too wide for the text column grows into the room beside
it, as far as the page's edge:

```{math}
:label: eq-wide
P := \begin{pmatrix}
0.222 & 0.222 & 0.215 & 0.187 & 0.081 & 0.038 & 0.029 & 0.006 & 0.001 \\
0.221 & 0.220 & 0.215 & 0.188 & 0.082 & 0.039 & 0.029 & 0.006 & 0.001 \\
0.207 & 0.209 & 0.210 & 0.194 & 0.090 & 0.046 & 0.036 & 0.008 & 0.001
\end{pmatrix}
```

By {eq}`eq-contraction` and {prf:ref}`thm-banach`, the orbit in
{numref}`fig-orbit` converges at the rates of {numref}`tbl-rates`;
{ref}`sec-metric` sets out the definitions.

```{figure} orbit.svg
:label: fig-orbit

An orbit of the iteration.
```

```{list-table} Rates of convergence
:label: tbl-rates
:header-rows: 1

* - Method
  - Rate
* - Iteration
  - Geometric
* - Newton
  - Quadratic
```

```{aside}
An aside, set in the gutter like a margin note.
```

% A numbered subsection holding a numbered sub-subsection, the level the
% books' PDFs set bold and upright (tests/e2e: "house style").
### Rates of convergence

Iteration's rate comes from the contraction itself.

#### The geometric rate

After $n$ steps the distance to the fixed point is at most $\beta^n$ times
the first distance.

[^a]: The footnote.
[^b]: A second footnote, with a [link](https://quantecon.org).

    Its second paragraph, after a break (tests/e2e: "footnotes").

[^c]: A note with a parenthesised list:

    % fancy: lower-alpha parens
    1. the first case;
    2. the second.

[^d]: A note that ends in code:

    ```python
    x = 1
    ```
