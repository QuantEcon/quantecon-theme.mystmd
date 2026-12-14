(quantecon-environment)=
# The `quantecon` environment

Every QuantEcon lecture series builds in a conda environment called `quantecon`. Each lecture
repository defines it in an `environment.yml` at its root, pinned to the versions that the
series' CI and live site use.

:::{tip}
If you are using a Mac with Apple silicon (`arm64`), take these extra steps before you set up
the environment:

1. Install the Apple silicon (`arm64`) build of Anaconda.
2. Install [Homebrew](https://brew.sh), which installs some binary packages.
3. Run

   ```bash
   brew install cbc pkg-config
   ```
:::

## From a lecture repository

If you are working on a lecture series, build the environment from the file in your clone. It is
already on your machine, and it matches what CI builds with.

1. In the root of your clone, create the environment:

   ```bash
   conda env create -f environment.yml
   ```

2. Activate it:

   ```bash
   conda activate quantecon
   ```

A lecture repository's file holds only what a build needs. To also open MyST Markdown files as
notebooks in JupyterLab, add the authoring tools:

```bash
pip install jupyterlab-myst jupytext
```

## Without a lecture repository

To set up before you clone a series, or for QuantEcon work outside the lectures, use the general
{download}`environment.yml <https://raw.githubusercontent.com/QuantEcon/.github/main/environment.yml>`.
It has the lecture series' Anaconda release and build tools, and includes the authoring tools. It
is tested on Linux, macOS and Windows whenever it changes, and every week.

Download it, then create and activate the environment with the same two commands as above.

## Keep it current

Whichever file built it, the environment is called `quantecon`, so you have one at a time. Series
can pin different versions of a few build packages. When you move to another series, or when a
series changes its `environment.yml`, update the environment from that series' file:

```bash
conda env update --file environment.yml --prune
```

To start again from scratch instead, remove the environment and create it again:

```bash
conda env remove -n quantecon
```

See the [conda docs](https://docs.conda.io/projects/conda/en/latest/user-guide/tasks/manage-environments.html#updating-an-environment)
for more on updating an environment.
