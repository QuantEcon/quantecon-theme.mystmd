---
title: Outline page
# The one page in the fixtures that declares downloads of its own, listed
# after the project's (myst.yml.in) by `downloads-listed`. The main fixture
# declares none, so its Downloads control is absent.
downloads:
  - url: https://example.org/outline-page.pdf
    title: Outline page (PDF)
---

# Outline page

This page exercises the "On this page" panel: three levels of headings under
project numbering, so entries carry the heading's own enumerator.

## First section

Short section; scrolling here should mark it.

### First subsection

A level-three entry, indented in the panel.

#### A level-four subsection

A level-four entry: listed under its h3, indented one step further, and shown
only while that h3 or one of its own h4s is current.

#### Another level-four subsection

A second one, so the sub-list is a list.

### Second subsection

Another one.

## Second section

Enough text to scroll. Lorem ipsum dolor sit amet, consectetur adipiscing elit.
Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad
minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea
commodo consequat.

The same drawing, black on a transparent background, three ways: a figure, an
image directive and a markdown image. In dark mode each sits on white.

:::{figure} diagram.svg
:alt: A figure drawn for a white page
:width: 240px

A figure.
:::

```{image} diagram.svg
:alt: An image drawn for a white page
:width: 240px
```

![A markdown image drawn for a white page](diagram.svg)

Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu
fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in
culpa qui officia deserunt mollit anim id est laborum.

Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor
incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis
nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.

Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu
fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in
culpa qui officia deserunt mollit anim id est laborum.

Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor
incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis
nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.

Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu
fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in
culpa qui officia deserunt mollit anim id est laborum.

Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor
incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis
nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.

% Algorithms for the `algorithm-continuous` tests in theme.spec.ts. They sit
% here because this page has no snapshot, so they move no baseline.

The jump chain algorithm, numbered continuously as algorithm2e numbers it: the
loop body is lines 3–7 and the closing **end** is line 8.

```{prf:algorithm} Jump chain algorithm
:label: algo-jump-chain
:class: algorithm-continuous

1. draw $Y_0$ from $\psi$, set $J_0 = 0$ and $k=1$
2. **while** $t < \infty$ **do**
   1. draw $W_k$ independently from Exp$(\lambda(Y_{k-1}))$
   2. $J_k \leftarrow J_{k-1} + W_k$
   3. $X_t \leftarrow Y_{k-1}$ for all $t$ in $[J_{k-1}, J_k)$
   4. draw $Y_k$ from $\Pi(Y_{k-1}, \cdot)$
   5. $k \leftarrow k+1$
3. **end**
```

Without the class, each list numbers from 1, as upstream renders it.

```{prf:algorithm} Restarting loop
:label: algo-restart

1. set $x \leftarrow x_0$
2. **while** $|x - Tx| > \epsilon$ **do**
   1. $x \leftarrow Tx$
   2. record $x$
3. **return** $x$
```

Lists stamped with parenthesised styles, as a project's enumerated statements
are: continuous numbering stays decimal; without the class the stamped
markers stand.

```{prf:algorithm} Stamped, continuous
:label: algo-stamped-continuous
:class: algorithm-continuous

% fancy: lower-roman parens
1. **for** $i = 1, \dots, n$ **do**
   % fancy: lower-alpha parens
   1. update $x_i$
2. **return** $x$
```

```{prf:algorithm} Stamped, without the class
:label: algo-stamped

% fancy: lower-roman parens
1. **for** $i = 1, \dots, n$ **do**
   % fancy: lower-alpha parens
   1. update $x_i$
2. **return** $x$
```

Bulleted remarks under a step are not lines: they keep their bullets and take
no number.

```{prf:algorithm} Steps with remarks
:label: algo-remarks
:class: algorithm-continuous

1. set $x \leftarrow x_0$
   - any point of the space will do
2. **while** $|x - Tx| > \epsilon$ **do**
   1. $x \leftarrow Tx$
      - one application of the operator
      - the distance to the fixed point shrinks
   2. record $x$
3. **return** $x$
```

A list written to start at 5 is still numbered from line 1.

```{prf:algorithm} Written from five
:label: algo-start
:class: algorithm-continuous

5. set $k \leftarrow 0$
6. **repeat**
   1. $k \leftarrow k + 1$
```

As a dropdown, and with the class in capitals.

```{prf:algorithm} Folded
:label: algo-dropdown
:class: dropdown algorithm-continuous

1. **for** $i = 1, \dots, n$ **do**
   1. update $x_i$
2. **return** $x$
```

```{prf:algorithm} In capitals
:label: algo-capitals
:class: Algorithm-Continuous

1. **for** $i = 1, \dots, n$ **do**
   1. update $x_i$
2. **return** $x$
```

A list in a note or a dropdown inside a step is that directive's own list:
it numbers from 1, and the algorithm's count runs on past it.

````{prf:algorithm} Directives inside steps
:label: algo-nested
:class: algorithm-continuous

1. set $x \leftarrow x_0$
2. **while** $|x - Tx| > \epsilon$ **do**
   1. $x \leftarrow Tx$

      ```{note}
      Two ways to stop early:

      1. a budget of iterations
      2. a tolerance on the step
      ```

   2. record $x$

      ```{dropdown} Why record it
      1. to plot the path
      2. to check convergence
      ```

3. **return** $x$
````

An algorithm inside a proof numbers its own lines, as one on its own does.

````{prf:proof}
The loop runs until $k$ reaches $n$:

```{prf:algorithm} Inside a proof
:label: algo-in-proof
:class: algorithm-continuous

1. set $k \leftarrow 0$
2. **repeat**
   1. $k \leftarrow k + 1$
3. **return** $k$
```
````

## Last section

Deliberately short, so it can never reach the activation window on its own and
only the bottom-of-page rule can mark it.
