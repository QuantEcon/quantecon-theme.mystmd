# Writing using Markdown (MyST) Files

The [Executable Book Project](https://executablebooks.org) has defined an extended markdown
syntax called [MyST](https://myst-parser.readthedocs.io/en/latest/using/syntax.html).

Some benefits of `MyST` over `RST` are:

1. syntax is easier to remember
2. good support for `markdown` highlighting in many code editors
3. less susceptible to issues with whitespace.

Some benefits of using MyST Markdown files over `.ipynb` files are:

1. easier to manage version control
2. simpler file format

## Writing environment: code editors

MyST Markdown is another flavor of the commonly used `markdown` syntax that
brings over some useful features from `RestructuredText` such as `directives` and
`roles`. The syntax is an extension over `commonmark` markdown so many code editors
that can highlight `markdown` can highlight `myst` (for the most part).

Syntax highlighting is useful as it helps identify issues in syntax, such as
not properly closing some markup.

If you are using VS Code to edit a file there is a [MyST Extension](https://marketplace.visualstudio.com/items?itemName=ExecutableBookProject.myst-highlight) available to
help with syntax highlighting, auto-completion, in-place directive lookups, and previews.

## Converting to a Jupyter notebook

You can also easily convert [md to ipynb using jupytext](converting/md-ipynb)

## Using JupyterLab

To render MyST Markdown inside JupyterLab, see [Using `jupyterlab-myst`](jupyterlab-myst).

## MyST resources

1. [MyST Syntax Guide](https://myst-parser.readthedocs.io/en/latest/using/syntax.html)