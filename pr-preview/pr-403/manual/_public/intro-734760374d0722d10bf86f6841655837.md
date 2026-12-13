# QuantEcon Operations Manual

How QuantEcon works: the workflows, conventions and infrastructure behind the lectures, in one place.

```{warning}
:class: rule
This site is public. Never add credentials or private information: team members keep those in the
repository's [wiki](https://github.com/QuantEcon/manual/wiki), which is private.
```

(intro:start-here)=
## Start here

New to QuantEcon? Most changes to a lecture follow the same workflow: set up once, then take each change
from a branch to a merged pull request.

:::{figure} _static/start-here.svg
:class: diagram
:alt: The most common workflow for a change to a lecture. Once: set up the quantecon environment. Then, for each change: branch with git checkout -b, write in house style, build locally with jb build lectures, and open a pull request. A reviewer checks it, and either asks for changes, which sends the work back to writing, or approves it. A maintainer then merges it.

The most common workflow for a change to a lecture. The blue steps are yours; a reviewer and a
maintainer take the others.
:::

:::{div}
:class: steps
1. **Set up the environment.** Create the shared [`quantecon` environment](environment.md) once. It
   builds every lecture.
2. **Branch with Git.** Make each change on a branch of its own, and push the branch when it is ready.
   See [](workflows/git.md).
3. **Write in house style.** Start with the writing conventions. The rest of the style guide covers code,
   maths, figures and references. See [](styleguide/writing.md).
4. **Build locally.** Run `jb build lectures` and read the pages you changed before you push. See
   [](build/locally.md).
5. **Open a pull request.** Push the branch and ask for a review, as
   [the pull request page](team/pull-request.md) describes. A maintainer merges it once it is approved
   and the checks are green. In a lecture repository a merge does not publish the site: see
   [](publish/publishing.md).
:::

## Find your task

Other work has its own page. Go to the one for the job in front of you.

::::{grid} 1 2 3 3

:::{grid-item-card}
:link: styleguide/writing
:link-type: doc
**Edit or write a lecture**

The writing rules, then MyST and a local build.
:::
:::{grid-item-card}
:link: team/pull-request
:link-type: doc
**Open or review a pull request**

How a change is proposed and reviewed, and what the labels mean.
:::
:::{grid-item-card}
:link: publish/publishing
:link-type: doc
**Publish a lecture site**

Release a site, or undo a bad publish.
:::
:::{grid-item-card}
:link: team/translation
:link-type: doc
**Translate a lecture**

How the translated editions are made.
:::
:::{grid-item-card}
:link: workflows/tailnet
:link-type: doc
**Run code on a server**

Join the tailnet, then use a QuantEcon server.
:::
:::{grid-item-card}
:link: styleguide/repos
:link-type: doc
**Start a new repository**

Name it and set it up by our conventions.
:::
:::{grid-item-card}
:link: tools/development
:link-type: doc
**Work on a theme or `QuantEcon.py`**

The tooling for the themes and the library.
:::
:::{grid-item-card}
:link: tools/github-actions
:link-type: doc
**Understand a CI workflow**

What each GitHub Actions workflow does.
:::
:::{grid-item-card}
:link: operations/contractors
:link-type: doc
**Submit a timesheet or invoice**

For contractors: hours and invoices.
:::
::::
