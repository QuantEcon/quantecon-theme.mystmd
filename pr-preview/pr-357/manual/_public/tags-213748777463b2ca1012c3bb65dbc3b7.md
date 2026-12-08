(team/tags)=
# Labels

```{seealso}
**Related QEPs** — [QEP-2: Standard GitHub Label Set and Labelling Policy](https://quantecon.github.io/qeps/qep-0002-standard-github-labels) · **v3**
```

Labels (GitHub's name for tags) say what kind of work an issue or pull request is, so that
the team can filter and triage across repositories.

The label set and the rules for applying it are decided in QEP-2, and every QuantEcon repository uses the same core set.

This page is a summary. If the two disagree, the QEP is right.

## Choosing a type

Every issue takes exactly one **Type** label, chosen at triage.
The one exception is an umbrella issue that only groups sub-issues, which takes none.

| Label | Use it when |
|---|---|
| `bug` | Something is wrong or broken: wrong maths, erroring code, broken rendering |
| `enhancement` | Existing content or functionality gets better: clearer exposition, a new exercise, improved figures |
| `documentation` | The change is to docs *about the repository*, such as a README or contributing guide |
| `infrastructure` | Substantial CI, build, deploy or tooling work that a teammate should know shipped |
| `maintenance` | Routine housekeeping: style, formatting, environment and dependency upkeep |
| `question` | Someone needs an answer; it is done when answered |
| `discuss` | The team needs to deliberate or decide, and there is no single right answer |

Lecture repositories and software repositories each add a few Type labels of their own.
QEP-2 lists them.

Three boundaries cause most of the confusion:

- **`bug` or `enhancement`?** What the text already promises decides, not the size of the fix.
  A section headed "Existence and uniqueness" that proves only existence is a `bug`.
- **`infrastructure` or `maintenance`?** Effort decides, not which files were touched.
  If the change would appear in a release note it is `infrastructure`.
- **`documentation` is never product content.** A wrong lecture, or a wrong page in this manual,
  is a `bug`; a gap is an `enhancement`.

## The other labels

- **Priority.** `high-priority` and `low-priority` mark the outliers only.
  An issue with a Type label and no priority label is normal priority.
- **Security.** `security` sits alongside the Type label when a change touches credentials,
  workflow permissions or the supply chain.
- **Community.** `good first issue` and `help wanted`.
  Apply `good first issue` only to a self-contained task with clear acceptance criteria.
- **Workflow.** `do-not-merge` is a voluntary hold on a pull request that could otherwise merge.
- **Closing.** `duplicate` and `wontfix` record why an issue was closed without action.
  Link the surviving issue, or say in one sentence why.

## Rules of thumb

- An issue with no labels at all still needs triage, unless it is an umbrella issue.
- A `discuss` issue should not stay open indefinitely.
  Once it reaches a conclusion, record the decision and close it, or open a follow-up issue for the work.
- Do not track status with labels (such as "in progress" or "ready").
  Use the pull request's draft state, reviews and assignees.

## Labels applied by automation

`automated`, `broken-links`, `build-failure` and `dependencies` are applied by bots and
scheduled workflows.

Do not apply them by hand.
