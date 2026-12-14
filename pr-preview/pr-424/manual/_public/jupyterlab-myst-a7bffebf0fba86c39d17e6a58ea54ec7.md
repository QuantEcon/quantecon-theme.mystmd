# Using `jupyterlab-myst`

```{tip}
Use the latest version of `jupyterlab-myst`: each release supports more of the syntax our lectures use,
such as exercise directives.

A good [tutorial is available here](https://mystmd.org/guide/quickstart-jupyter-lab-myst).
```

The `jupyterlab-myst` extension lets JupyterLab render the extra syntax that MyST adds to Markdown.

These elements include:

1. [Admonitions](https://mystmd.org/spec/admonitions)
2. [Figures and Images](https://mystmd.org/spec/figures) that have customizable options through directive metadata
3. [Math](https://mystmd.org/spec/math) that can be referenced via labels
4. [References and Cross References](https://mystmd.org/spec/references) that are more advanced than basic markdown
5. [Footnotes](https://mystmd.org/spec/footnotes)

In addition, it fully supports [CommonMark](https://mystmd.org/spec/commonmark) Markdown.


## Installing `jupyterlab-myst`

To install [jupyterlab-myst](https://github.com/jupyter-book/jupyterlab-myst)

```bash
pip install jupyterlab-myst
```

If you already have a version installed, you can get the latest using

```bash
pip install --upgrade jupyterlab-myst
```

````{admonition} Install Jupytext for automatic conversions
:class: note
To ensure you are able to open `md` files directly as `ipynb` files then you will need to make sure that
`jupytext` is installed in your environment:

```bash
pip install jupytext
```
````

Then when you start JupyterLab, MyST rendering is available inside Markdown cells.

A {download}`MyST demo notebook <../demo/myst-demo.ipynb>` is available for download to see how each element will render.

You may need to use **Open With → Notebook** in JupyterLab.

```{tip}
You can [convert this notebook using `jupytext`](#converting/ipynb-md) to include in Jupyter Book,
and the equivalent Jupyter Book rendering [can be seen here](../demo/myst-demo-jupytext).
```