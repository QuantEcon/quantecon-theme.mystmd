# Using `jupyterlab-myst`

```{warning} 
**Date:** 05-Feb-2024

Make sure you are using the latest `jupyterlab-myst`. There are a lot of new features being released
such as full support for exercise directives. Our lecture pages viewed through `jupyterlab-myst` are
almost fully supported.

A good [tutorial is available here](https://mystmd.org/guide/quickstart-jupyter-lab-myst)
```

This `jupyterlab-myst` plugin for `jupyterlab` enables the jupyter rendering system to render additional syntax elements that are introduced by `MyST` markdown.

These elements include:

1. [Admonitions](https://mystmd.org/spec/admonitions)
2. [Figures and Images](https://mystmd.org/spec/figures) that have customizable options through directive metadata
3. [Math](https://mystmd.org/spec/math) that can be referenced via labels
4. [References and Cross References](https://mystmd.org/spec/references) that are more advanced than basic markdown
5. [Footnotes](https://mystmd.org/spec/footnotes)

in addition it provides full support of [CommonMark](https://mystmd.org/spec/commonmark) Markdown.


## Installing `jupyterlab-myst`

To install [jupyterlab-myst](https://github.com/jupyter-book/jupyterlab-myst)

```bash
pip install jupyterlab-myst
```

If you already have a version installed, you can get the latest using

```bash
pip install --upgrade jupyterlab-myst
```

````{note} Install Jupytext for Automatic Conversions
To ensure you are able to open `md` files directly as `ipynb` files then you will need to make sure that
`jupytext` is installed in your environment

```bash
pip install jupytext
```
````

Then when you start `jupyter lab` the `MyST` rendering should be available to you inside of `markdown` cells.

A {download}`MyST demo notebook <../demo/myst-demo.ipynb>` is available for download to see how each element will render.

You may need to `open as a notebook` within `jupyter lab`

```{tip}
You can [convert this notebook using `jupytext`](converting/ipynb-md) to include in `jupyter book`
and the equivalent jupyter book rendering [can be seen here](../demo/myst-demo-jupytext)
```