(quantecon-environment)=
# The `quantecon` environment

There is an {download}`environment.yml <https://raw.githubusercontent.com/QuantEcon/.github/main/environment.yml>` file available to set up a general Anaconda environment that can be used to build all `quantecon` projects.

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
conda env update --file environment.yml --prune
```

with further info in the [conda docs](https://docs.conda.io/projects/conda/en/latest/user-guide/tasks/manage-environments.html#updating-an-environment).
:::

