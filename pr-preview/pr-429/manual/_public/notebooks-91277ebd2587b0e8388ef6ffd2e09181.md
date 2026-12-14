# Writing using notebooks

This section looks at using Notebooks as the source file for
writing lecture content.

```{note}
Jupyter notebooks can store MyST syntax in Markdown cells, but they do not render
its directives and roles without the [`jupyterlab-myst`](jupyterlab-myst) extension.
Jupyter Book renders them when it builds the HTML or PDF files.
```

## Building using Jupyter Book

You can write lectures directly in Jupyter notebooks. A notebook stores MyST markup in
its Markdown cells as plain text, and Jupyter Book parses it when it builds the HTML or
PDF files.

No special configuration is required:

1. write a notebook
2. add the notebook name to the `_toc.yml` file such as `markov`, without the `.ipynb` extension
3. use `jb build <project-folder>` or `jb build ./` if you are already in
   a project folder.

```{tip}
You can actually use both `ipynb` and `md` in the same project. You can prototype in
Jupyter notebooks and then convert them over to `md` at the end for easy maintenance
and version control.
```

## Converting to MyST Markdown

You can also easily convert [ipynb to md using jupytext](#converting/ipynb-md).
