# QuantEcon Operations Manual

This is the QuantEcon operations manual and userguide.

It documents QuantEcon operations and provides a single point of reference for
understanding how infrastructure is set up and maintained to support the
day to day operations of the project.

It provides **more opinionated** suggested workflows compared to the standard documentation
provided by projects such as [Jupyter Book](https://jupyter-book.readthedocs.io/v1/intro.html)

```{note}
Every pull request to this manual gets a preview build.
See {ref}`Documentation preview workflow <tools:github-actions:preview>`.
```

```{warning}
When updating this site please **do not** add any credential data or private information.
This repository powers a public facing website to improve accessibility

Team members keep these items in the repository's
[wiki](https://github.com/QuantEcon/manual/wiki) (private).
```

(intro:start-here)=
## Start here

New to QuantEcon? Work through these in order:

1. Set up {ref}`the quantecon environment <quantecon-environment>`, described below.
2. Read [](workflows/git.md) for how we branch and push.
3. Read [](team/pull-request.md) for how a change gets proposed, reviewed and merged.
4. Skim the style guide, starting with [](styleguide/writing.md).
5. Build a lecture on your own machine with [](build/locally.md).

After that, go to the page for the job in front of you:

| I want to... | Read |
|---|---|
| Edit or write a lecture | [](styleguide/writing.md), [](writing/myst.md), then [](build/locally.md) |
| Open or review a pull request | [](team/pull-request.md) and [](team/tags.md) |
| Publish a lecture site, or undo a bad publish | [](publish/publishing.md) |
| Translate a lecture | [](team/translation.md) |
| Run code on a QuantEcon server | [](workflows/tailnet.md), then [](workflows/server.md) |
| Start a new repository | [](styleguide/repos.md), then [](writing/new-repo.md) |
| Work on a theme or on `QuantEcon.py` | [](tools/development.md) |
| Understand a CI workflow | [](tools/github-actions.md) |
| Submit a timesheet or invoice | [](operations/contractors.md) |

(quantecon-environment)=
## The `quantecon` environment

There is a {download}`environment.yml <https://raw.githubusercontent.com/QuantEcon/.github/main/environment.yml>` file available to set up a general Anaconda environment that can be used to build all `quantecon` projects.

:::{tip}
If you are using an Apple running on `arm64` such as the `M1` or `M2` you will need the following additional steps before setting up your environment. 

1. Ensure you install the `M1` version of Anaconda Python. 
1. Install [homebrew](https://brew.sh) to install some binary packages
2. Run

   ```bash
   brew install cbc pkg-config
   ```
:::

To use it:

1. Download the {download}`environment.yml <https://raw.githubusercontent.com/QuantEcon/.github/main/environment.yml>` file
2. Use `conda` to build the environment using:
   ```bash
   conda env create -f environment.yml
   ```
3. Activate the environment using:
   ```bash
   conda activate quantecon
   ```

:::{tip}
If you already have a `quantecon` environment you can remove it using:

```bash
conda env remove -n quantecon
```

and then reinstall a fresh environment.

It is also possible to `update` your `quantecon` environment using:

```bash
conda env update --file environment.yml  --prune
```

with further info in the [conda docs](https://docs.conda.io/projects/conda/en/latest/user-guide/tasks/manage-environments.html#updating-an-environment)
:::

