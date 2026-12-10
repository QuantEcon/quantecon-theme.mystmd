# Content typography

Content renders at a flat 18px, set on the article rather than on the root:
the root stays at the browser's 16px, so a reader's own font-size preference
still applies and the toolbar's font-size control scales everything with it.
There is no breakpoint step, so nothing changes size under the reader as the
window narrows. The values below are measurements of the Sphinx lecture sites,
rounded to the 16px root where the Sphinx build sizes off its 18px one.

| Surface | Size | Notes |
| --- | --- | --- |
| prose | 18px | flat at every width |
| inline literals | 16px | `#af5f5f`; see [text colour schemes](text-color-schemes.md) |
| code blocks | 16px / 20px line | source and stored outputs alike; unchanged when live compute starts |
| callout bodies and titles | 16px | admonitions, exercises, proofs, dropdowns; nested callouts do not step down again |
| footer | 14.4px | faded to 70%; see [layout](layout.md#footer) |

## Code blocks

Source sits at 16px with a 20px line against the 18px prose, the Sphinx sites'
0.9 ratio. The frame is upstream's: an executable cell carries a grey frame and
a blue left rule, a plain fence or `{code-block}` directive a light fill and a
shadow, so a reader can tell a run cell from a shown snippet. The token palette
is described under [code highlighting](code-highlighting.md).

## Callouts

Admonition, exercise, proof and dropdown bodies step down to 16px, so an aside
reads as subordinate to the prose it interrupts; their titles take the same
size and keep upstream's medium weight. The step is off the root, so a note
inside an exercise renders at the same 16px as the exercise.

## Algorithm line numbers

A `{prf:algorithm}` writes its steps as an ordered list, with a nested list for
the body of each loop or branch, and by default each list numbers from 1, as
in upstream's themes. Add `:class: algorithm-continuous` to number every line
1…N straight through the nesting, as algorithm2e and other typeset pseudocode
do, so that prose can cite "line 7":

````markdown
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
````

The loop body reads 3–7 and the closing **end** 8. Nested steps keep their
indentation; only the count runs on. The numbers are decimal even where the
project gives its lists a roman or parenthesised style, and they sit where
the list's own numbers would, on the right in a right-to-left edition.

Only the items of numbered lists are lines. A bulleted item under a step is a
remark: it keeps its bullet and takes no number, and the count runs on past
it. A numbered list inside a directive within a step (a `{note}`, an
`{admonition}` or a `{dropdown}`) is not a line either: it is that directive's
own list, with its own numbering, and the count runs on past it. A list's own start
number is not read, so the first line is always 1, even where the list is
written from `5.`: the count belongs to the whole algorithm, and a start
number says where one list begins. The class can be written in any case and
combined with `dropdown`. It does nothing on other `prf:` kinds, and an
algorithm without it renders as before.

The numbering is the theme's, so it is on the HTML site only: a PDF, LaTeX or
Typst export from `myst build` numbers the lists as it always has.

## Links

Content links are QuantEcon blue (`#0072bc`, `#004979` on hover) with no
underline at rest, on plain links and cross-references alike; a solid underline
in the link's own colour appears on hover and on keyboard focus. This is the
Sphinx sites' behaviour. Visited links are not coloured. In dark mode links are
white, weight 600; the dark palette is an open design question (#237).

Links that open a hover preview -- cross-references, links to other lectures
that carry a description or thumbnail, Wikipedia and GitHub links -- carry a
small stacked-squares glyph after the label, at the size, gap and opacity
upstream gives the external-link arrow. Footnote markers and citations open a
preview too but take no glyph. The glyph is a pre-coloured image rather than
an icon in `currentColor`, so a site that re-points `--qe-link-color` recolours
the text and not the glyph.

The glyph is the non-colour cue on the links that have one. A plain internal
link with no preview has none at rest: `#0072bc` is 2.02:1 against the body
text, short of the 3:1 WCAG 1.4.1 asks before colour alone may mark a link,
and no link colour clears both that and 4.5:1 on white. That residue is the
cost of matching the lecture builds; closing it means a non-colour resting
cue, not a different blue.

## Copying maths

KaTeX renders each expression twice, as MathML for screen readers and as HTML
for the eye, so a browser's own copy pastes both, split across lines. The
lecture and book themes put each expression on the clipboard once, as its
TeX:

| Selected | Pasted |
| --- | --- |
| inline maths, `$\beta = 0.96$` | `$\beta = 0.96$` |
| display maths | `$$…$$` on a line of its own, without its equation number |

Inline maths always keeps its dollar signs, a lone number such as `$500$`
included. A selection that starts or ends inside an expression takes the whole
of it; one that only touches an expression, ending at its start or starting at
its end, leaves it out. Paragraph breaks are kept, table cells are separated by
tabs, and code keeps its white space but not its line numbers. Macros are
copied as written, so `$\EE x$` pastes as `$\EE x$`, not as their expansion;
see [maths macros](migrating.md#maths-macros).

A rich-text paste, into a document or an email, carries the same TeX, set left
to right, in the markup that was selected: emphasis, links, code, lists and
tables, inside the paragraph, list or table they came from. The page's
stylesheet does not come with it: classes are dropped, and links and images are
given their full addresses, so they still work from the paste. A selection
with no maths in it, and a copy from a form field or an editable region, is
copied by the browser as before.

Find-in-page still cannot match a phrase that runs across an expression,
because of the way KaTeX lays maths out. It cannot on the Sphinx sites
either.
