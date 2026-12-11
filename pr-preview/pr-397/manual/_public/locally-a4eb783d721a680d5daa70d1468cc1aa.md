(build/locally)=
# Building Locally

It is often useful to be able to build locally to preview the
lectures as they are written. This page details how to build both
the HTML and the PDF files.

## Building HTML

### Workflow

1. Activate the {ref}`quantecon environment <quantecon-environment>` using `conda`:
   ```bash
   conda activate quantecon
   ```
   ```{warning}
   Your `software environment` may change how the site is built. It is important to
   use the {ref}`quantecon environment <quantecon-environment>` to ensure consistent HTML output.
   ```
2. Build `HTML` files locally using [jb build command](https://jupyter-book.readthedocs.io/v1/start/build.html)
   ```bash
   jb build lectures
   ```
   or if you are editing files in the `lectures` folder you can use
   ```bash
   jb build ./
   ```
3. You can preview the `HTML` by following the instructions displayed by Jupyter Book and open
   the `index.html` file located in your `_build/html`.

   ::::{tab-set}

   :::{tab-item} Linux
   ```bash
   chrome lectures/_build/html/index.html
   ```
   or if you are editing in the `lectures` folder
   ```bash
   chrome _build/html/index.html
   ```   
   :::

   :::{tab-item} macOS
   ```bash
   open lectures/_build/html/index.html
   ```
      or if you are editing in the `lectures` folder
   ```bash
   open _build/html/index.html
   ```   
   :::

   ::::

## Building a PDF

```{note}
Your system will need the xelatex latex build system. This is not provided
by Jupyter Book and assumes that it is installed.
```

### Workflow

1. Activate the {ref}`quantecon environment <quantecon-environment>` using `conda`:
   ```bash
   conda activate quantecon
   ```
   ```{warning}
   Your `software environment` may change how the site is built. It is important to
   use the {ref}`quantecon environment <quantecon-environment>` to ensure consistent output.
   ```
2. Build `PDF` book style pdf locally using the `pdflatex` builder
   ```bash
   jb build lectures --builder=pdflatex
   ```
3. You can open the pdf that is located in your `_build/latex` folder.

   ::::{tab-set}

   :::{tab-item} Linux
   Open the folder `_build/latex` in your file manager and
   double click on the PDF of the book. This PDF is called
   `quantecon-python.pdf` for the Intermediate Python website.

   From the terminal you can use `xdg-open`:

   ```bash
   xdg-open lectures/_build/latex/quantecon-python.pdf
   ```
   or if you are editing in the `lectures` folder

   ```bash
   xdg-open _build/latex/quantecon-python.pdf
   ```
   :::

   :::{tab-item} macOS
   Open the folder `_build/latex` in a Finder window and then
   double click on the PDF of the book. This PDF is called
   `quantecon-python.pdf` for the Intermediate Python website.

   From the terminal you can use `open`:

   ```bash
   open lectures/_build/latex/quantecon-python.pdf
   ```
   or if you are editing in the `lectures` folder
   
   ```bash
   open _build/latex/quantecon-python.pdf
   ```   
   :::

   ::::