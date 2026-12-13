---
jupytext:
  text_representation:
    extension: .md
    format_name: myst
kernelspec:
  display_name: Python 3
  language: python
  name: python3
---

# Figures

```{admonition} Guiding principles
Please do not set the figure size and style unless there is a good reason to do so.

Use `code` generated figures whenever possible rather than include `static` files.

Every code-generated figure should carry a caption via `mystnb` figure metadata (rendered as "Fig N. caption"). **Exception:** figures inside `exercise`, `solution`, or `prf:` directives must stay uncaptioned — a caption wraps the image in a LaTeX float, which breaks the PDF build (`Not in outer par mode`).
```

```{seealso}
A QuantEcon lecture series sets its default figure size and padding style in `_config.yml`.
See the [figure style configuration](config:repo:lecture:figure-size) in the lecture repository setup guide.
```

Plots and figures can be either generated from `code` or 
included through the use of `static` image files (e.g. PNG or PDF) using
the `figure` directive.

```{seealso}
The Jupyter Book documentation for [figures](https://jupyter-book.readthedocs.io/v1/content/figures.html#figures) and [code generated images](https://jupyter-book.readthedocs.io/v1/content/code-outputs.html#images) are useful resources.
```

The following rules apply when including both figure types:

1. eliminate all titles embedded in matplotlib (i.e. no `ax.set_title`) — subplots are the exception (see below)
2. add a caption to the `figure` directive, or `caption` metadata to the `code-cell`, as documented in the [Jupyter Book docs](https://jupyter-book.readthedocs.io/v1/reference/cheatsheet.html#figures-and-images)
3. use lower case for captions, except for the first letter (and proper nouns)
4. keep the caption to about five or six words
5. set a descriptive `name` for use as a reference with `numref`
6. axis labels should be lower case ("time" not "Time", etc.)
7. keep the `box` around `matplotlib` figures for consistency across the lectures (i.e. **do not** use `ax.spines[['top', 'right']].set_visible(False)`)
8. use `lw=2` for all matplotlib figures that have line charts
9. make figures about 80% to 100% of the width of the text, so they are easy to read
10. give every figure alt text that says what the figure shows (see {ref}`alt text <styleguide:figures:alt-text>`)

:::{admonition} Subplots are the exception
:class: note
A `code-cell` caption applies to the figure as a whole, so it cannot label the individual panels of a multi-panel figure.

Figures with multiple subplots may therefore keep per-axis titles (`ax.set_title`) so that the reader can tell what each panel shows.

Add these titles only where they aid clarity and keep them short:

```python
fig, axes = plt.subplots(1, 3)
for t, ax in zip((0, 1, 2), axes):
    ax.plot(x, y[t], lw=2)
    ax.set_title(f'time step {t}')
```
:::

```{seealso}
The [Jupyter Book documentation](https://jupyter-book.readthedocs.io/v1/reference/cheatsheet.html#referencing-figures) shows how to use the `numref` role.
```

`````{admonition} Code generated figures
:class: tip

Make sure your code returns a single figure object from the code cell.

To caption these figures you need to use `mystnb` metadata on the `{code-cell}` directive such as

````md
```{code-cell} ipython3
---
mystnb:
  figure:
    caption: GDP per capita vs. life expectancy
    name: fig-gdppc-le
  image:
    alt: Scatter plot of life expectancy against GDP per capita, rising steeply and then levelling off
---
<code>
```
````

```{warning}
Captioning a `{code-cell}` this way wraps its output in a LaTeX `figure` **float**.

A float nested inside an `exercise`, `solution`, or any `prf:` directive breaks the PDF build with `! LaTeX Error: Not in outer par mode.`

So do **not** add `mystnb: figure:` caption metadata to a `{code-cell}` that lives inside one of those directives — leave the cell uncaptioned (it still renders as an image).
```

For additional information [see the myst-nb docs](https://myst-nb.readthedocs.io/en/latest/render/format_code_cells.html#images-and-figures)
`````

## Plotly-generated figures

Plotly images are a good way to add interactivity to a lecture and make the data easier to explore
thanks to `hover` tip tools etc.

```{warning}
The usual way of adding `Figure` captions using `mystnb` cell-level configuration does not work for `plotly` figures. `plotly` returns
advanced `mime` type objects that cause `mystnb` to produce two captions for each `plotly` object, which in turn causes `sphinx` to
complain about duplicate figure labels. This was last checked with plotly 6 and myst-nb 1.4 in December 2026.
```

To include `plotly` figures we need to use the following pattern to ensure both HTML and PDF are supported.

```{important}
Since `plotly` v6 the default renderer emits only plotly's custom mime type
(`application/vnd.plotly.v1+json`), which `jupyter-book` / `myst-nb` cannot render — the cell output
appears as an **empty box** on the published site. Always pass `renderer="notebook_connected"` to
`fig.show()` so the cell emits HTML that MyST-NB can render directly, loading `plotly.js` from the
CDN (so viewing the figure requires network access).
```

Please include a `{only} latex` directive after the figure that includes a link back to the website for any `plotly` plots.

This link will always follow the pattern `https://<lecture-series>.quantecon.org/{filename}.html#{labelref}`. 

Example:

````md
(fig-scatter-example)=
```{code-cell} ipython3
import plotly.express as px
fig = px.scatter(x=[0, 1, 2, 3, 4], y=[0, 1, 4, 9, 16])
fig.show(renderer="notebook_connected")
```

```{only} latex
This figure is interactive --- you may [click here to see this figure on the website](https://intro.quantecon.org/plotly.html#fig-scatter-example)
```
````

This snippet would look like the following:

(fig-scatter-example)=
```{code-cell} ipython3
import plotly.express as px
fig = px.scatter(x=[0, 1, 2, 3, 4], y=[0, 1, 4, 9, 16])
fig.show(renderer="notebook_connected")
```

```{only} latex
This figure is interactive — you may [click here to see this figure on the website](https://manual.quantecon.org/styleguide/figures.html#fig-scatter-example)
```

You will notice that the `{only} latex` information is not seen here as that will only be processed by the `latex` builder.

````{note}
You may use the `{ref}` role to reference the figure in the document
```md
{ref}`Plotly scatter plot <fig-scatter-example>`. 
```
such as {ref}`Plotly scatter plot <fig-scatter-example>` but **you need to supply the title text in the link**.

You **cannot** use `{numref}` at this time. 
````

(styleguide:figures:alt-text)=
## Alt text

Every figure needs alt text.

Alt text is what a screen reader says in place of the image, and what a browser shows if the image fails to load.

A caption does not replace it: the caption names the figure, while the alt text says what the figure shows.

For a code-generated figure, add `image: alt:` to the `mystnb` metadata, beside the caption:

````md
```{code-cell} ipython3
---
mystnb:
  figure:
    caption: GDP per capita vs. life expectancy
    name: fig-gdppc-le
  image:
    alt: Scatter plot of life expectancy against GDP per capita, rising steeply and then levelling off
---
<code>
```
````

For a static image, use the `:alt:` option of the `figure` or `image` directive:

````md
```{figure} /_static/lecture_specific/schelling/grid.png
:alt: A grid of orange and green cells, with the two colors clustered into separate regions
:name: fig-schelling-grid

Final state of the segregation model
```
````

When writing alt text:

- say what a reader would learn from the figure, not just what kind of chart it is
- keep it to one or two sentences
- do not start with "Image of" or "Figure showing", as screen readers announce that already
- do not repeat the caption
- leave out the title text of a Markdown image (`![alt](path "title")`) unless you want a tooltip; it is not alt text
