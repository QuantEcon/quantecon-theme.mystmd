# GitHub Pull Requests

This page documents the QuantEcon conventions when submitting a pull request
via `GitHub`

## Before you open one

It's worth a quick look for work already in flight on the same files.

```bash
gh pr list --state open                   # scan the open list
gh pr diff <number> --name-only           # what files does that PR touch?
```

If something is already open, prefer building on it --- review it, push a commit
to the branch, or comment with what you'd change. Opening a parallel PR means
two people solving the same problem and someone's work being discarded at merge
time.

Sometimes a fresh branch really is simpler --- when the changes have grown well
beyond the original, for instance. That's fine. In that case, say so on the
original PR, credit the author with a `Co-Authored-By` trailer, and close it
with a pointer to the replacement.

```{tip}
The same applies in reverse. If a PR of yours is superseded, the work still
counted --- it usually shaped whatever replaced it.
```

### Sweeping changes

A related case: you notice a convention that's now documented in this manual ---
a naming rule, an updated API --- and could apply it across many files at once.

```{seealso}
The style guide is where these conventions land --- see
[](../styleguide/writing), [](../styleguide/code) and
[](../styleguide/jax).
```

Before opening that PR, consider whether the fix will simply arrive on its own.
Lectures under active revision will pick up the convention as they're rewritten,
so a sweep across them mostly creates merge conflicts for work already underway.

A reasonable middle path:

- Apply the sweep to files **nobody is currently working on**, where the
  convention would otherwise take a long time to arrive.
- Leave the rest to the PRs already in flight, and mention in your description
  which files you skipped and why.

```{note}
This is a preference, not a rule. A cross-cutting cleanup is sometimes exactly
what's needed --- just check the open PRs first so the decision is a deliberate
one.
```

## Setup

When setting up a pull request **always** fill in the top level comment box with 
a detailed description of what the pull request does. 

If the PR requires multiple tasks, please use `checkboxes`.  

```{tip}
These checkboxes provide a progress indicator and clearly identify the PR as in-work if all checkboxes haven't been addressed. 
```

If relevant, always link a pull request with any related issues. 

```{important}
If you are confident the PR addresses all aspects of an Issue then please use `fixes #{number}` in the top level comment box.

This will close the Issue when the PR is merged.
```

## Use GitHub features

When opening a Pull Request, unless the PR is ready for review, please mark it as `DRAFT`. 

To mark a PR as DRAFT you need to use the drop down option when opening the PR. 

```{figure} _static/mark-pr-draft.png
:alt: The Create pull request dropdown on GitHub, open to show the Create draft pull request option
```

this clearly identifies a PR as in-work and not ready for review. 

```{figure} _static/draft-pr-1.png
:alt: A pull request in a list on GitHub, with the word Draft after its number and author
:scale: 50%
```

and this is clearly shown in the title of the PR

```{figure} _static/draft-pr-2.png
:alt: A pull request page on GitHub with a grey Draft badge under the title
```

Once a PR is ready, then please use the "Ready for review" button. 

```{figure} _static/pr-ready-review.png
:alt: The merge box of a draft pull request on GitHub, with a Ready for review button
```

(team/pull-request:review)=
## Review and merge

Marking a pull request "Ready for review" hands it to a reviewer.
This section covers what happens next.

### When a pull request is ready

Before you ask for a review, check that:

- every CI check is green --- for a lecture or for this manual, the build is the test;
- you have opened the preview build and looked at the pages you changed;
- the description says what changed and why, and links the issue;
- every checkbox in the description is ticked, or the open ones are explained.

Then request a reviewer.
If you do not know who to ask, look at who last changed the same files.

### Reviewing

As a reviewer:

- **Read the preview as well as the diff.** A diff shows the Markdown, not the rendered math, figures and
  cross-references. See {ref}`Documentation preview workflow <tools:github-actions:preview>`.
- **Check the change against the style guide** rather than against personal taste. If the style guide is
  silent or wrong, say so and open an issue to fix it there.
- **Use GitHub suggestions for small fixes**, so the author can accept them with one click.
- **Finish with a clear verdict:** approve, or request changes and say which comments must be dealt with
  before merge.

As an author, answer every comment, either with a commit or with a reason.

### Merging

A maintainer of the repository merges the pull request once it is approved and the checks are green.

```{important}
Merging does not always publish.

- In a **lecture repository**, a merge to `main` changes the source only.
  The live site changes when someone publishes a release. See [](../publish/publishing).
- In **this manual**, a merge to `main` rebuilds and deploys the live site straight away.
```

After the merge, check that linked issues closed, and delete the branch.
