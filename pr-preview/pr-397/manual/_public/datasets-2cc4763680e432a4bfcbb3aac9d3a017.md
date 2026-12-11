(styleguide:datasets)=
# Data

Lecture data lives in one place: [QuantEcon/data-lectures](https://github.com/QuantEcon/data-lectures).

The repository snapshots each upstream source, with its licence and provenance recorded
beside the file, so that a lecture build never depends on a third-party host staying up.

This page gives the rules a lecture author needs.
The full convention is the [data-lectures README](https://github.com/QuantEcon/data-lectures#readme).

## The rules

1. **Never commit a new dataset into a lecture repository.**
   To add one, follow [Adding a dataset](https://github.com/QuantEcon/data-lectures#adding-a-dataset)
   in the data-lectures README.
2. **Read a file with the URL form for the runtime the code runs in.**
   The two forms are given below.
3. **Never use `media.githubusercontent.com`, and never pin a branch other than `main`.**
4. **Prefer a data-lectures snapshot to a live API call.**
   Keep a live call only where using the API is itself the lesson.
   If the series you need has no snapshot, open an issue in data-lectures.

## Which URL to use

There is no single safe form: it depends on where the code runs.

**CPython**: site notebooks, Colab, and every series except `lecture-wasm`.

```text
https://github.com/QuantEcon/data-lectures/raw/main/lectures/<file>
```

**The browser**: `lecture-wasm` code cells, which run under Pyodide.

```text
https://raw.githubusercontent.com/QuantEcon/data-lectures/main/lectures/<file>
```

For example, in a lecture that runs under CPython:

```python
import pandas as pd

data_url = "https://github.com/QuantEcon/data-lectures/raw/main/lectures/"
df = pd.read_excel(data_url + "mpd2020.xlsx")
```

The `github.com/.../raw/` form answers with a redirect that a browser refuses to follow from
another site, so it fails in `lecture-wasm`.

The `media.githubusercontent.com` host serves only files stored in Git LFS, and none of the
published files are, so every such URL returns a 404.

Prose links and `{download}` targets are ordinary navigations, so either form works there.

:::{admonition} Future: the `qeld` package
:class: tip
A data package, `qeld`, is planned.
Lecture code will then write `qeld.url('<file>')` in place of the URL, and the package will pick the right form for the runtime.

It has not shipped yet, so use the URLs above until it does.
They are permanent and will keep working afterwards.
:::

(styleguide:datasets:plain-read)=
## Keep the read to one line

Read a file in one plain call, as in the example above:

```python
df = pd.read_csv(data_url + "<file>.csv")
```

**Do not add a timeout, a status check or a retry to the call.**
Each one is a line that teaches nothing about the lecture's subject.

Reliability is handled in the data layer, in data-lectures and the planned data package, and not
in each lecture.

This is a decision, not an oversight. Reviewers and review bots should not ask for these guards
in a lecture pull request. If a read is unreliable, open an issue in
[data-lectures](https://github.com/QuantEcon/data-lectures/issues).

:::{warning}
Never write `pd.read_csv(url, storage_options={"timeout": 5})`.
For an HTTP URL, pandas sends `storage_options` as request headers, so the call succeeds and no
timeout is set.
:::

The same rule covers the few lectures that fetch a file with `requests.get` and pass the bytes on:
keep the call plain.

## Live APIs

A live API call makes a lecture's build depend on a service we do not control.

Use one only to teach how to access data.

To *get* data, read a snapshot from data-lectures.

Snapshots of a moving source, such as FRED or the World Bank, are refreshed there on a schedule.
