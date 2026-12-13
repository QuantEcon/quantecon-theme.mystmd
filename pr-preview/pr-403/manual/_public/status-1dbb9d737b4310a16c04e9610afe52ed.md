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

# Build status of this manual

The pages of this manual that run code are executed each time the manual is built, and a cell that raises an error fails the build of a pull request.

For the lecture sites, see [Lecture build status](stats/lectures.md).

(status:machine-details)=

This manual is built on GitHub-hosted `ubuntu-latest` runners, without a GPU.

The GPU lecture series are built through GitHub Actions on [RunsOn](https://runs-on.com)
self-hosted runners in the QuantEcon AWS account, which provision a GPU-enabled EC2 instance (e.g.
`g4dn.2xlarge`) on demand for each job. See
{ref}`Setting up GitHub Actions builds that use a GPU <config:publishing:gpu>` for the runner configuration.