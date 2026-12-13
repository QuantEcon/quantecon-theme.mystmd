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

# Build Status of This Manual

This table contains the latest execution statistics for the pages of this manual that run code.

For the lecture sites, see [Lecture Build Status](stats/lectures.md).

```{nb-exec-table}
```

(status:machine-details)=

These lectures are built on `linux` instances through GitHub Actions using [RunsOn](https://runs-on.com)
self-hosted runners in the QuantEcon AWS account, which provision a GPU-enabled EC2 instance (e.g.
`g4dn.2xlarge`) on demand for each job. See
{ref}`Setting up GitHub Actions builds that use a GPU <config:publishing:gpu>` for the runner configuration.