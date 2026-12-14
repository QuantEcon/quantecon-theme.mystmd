(operations/qeps)=
# QuantEcon Enhancement Proposals (QEPs)

```{seealso}
**Related QEPs** — [QEP-1: QEP Purpose and Process](https://quantecon.github.io/qeps/qep-0001-purpose-and-process) · **v4**
```

QEPs document decisions that affect **multiple repositories** or **how the QuantEcon team
operates** — label conventions, editorial policy, tooling standards, licensing, and similar
cross-cutting choices. Each QEP records *what* was decided, *when*, and *why*, so the
reasoning behind an organization-wide convention is easy to find later.

Routine, single-repository work does **not** need a QEP — the process is for choices that
reach across the project.

The proposals and the process that governs them live at:

**[quantecon.github.io/qeps](https://quantecon.github.io/qeps/)** (source: [QuantEcon/qeps](https://github.com/QuantEcon/qeps))

## How it works

The workflow has four stages, defined formally in QEP-1:

1. **Discussion** — open an issue to check whether a QEP is actually needed.
2. **Drafting** — write the proposal from the template, marked `Status: Draft`, and open a
   pull request.
3. **Comment period** — announce the PR and leave a 1–2 week window for review.
4. **Resolution** — the Core Maintainers reach a decision by lazy consensus and merge the PR
   with the outcome recorded (`Accepted`, `Rejected`, or `Withdrawn`).

```{tip}
Anyone in the community can propose a QEP; the Core Maintainers make the final decision at the
end of the comment period.
```

```{seealso}
For the proposal template, the full process (QEP-1), and the index of accepted proposals, see
[quantecon.github.io/qeps](https://quantecon.github.io/qeps/).
```

(operations/qeps:referencing)=
## Referencing a QEP from the manual

Some manual pages explain how to apply a rule that a QEP decides.
Such a page says so at the top, and records the version of the QEP it was written against.

Put a `seealso` block directly under the page title:

````md
```{seealso}
**Related QEPs** — [QEP-3: Repository Naming and Types](https://quantecon.github.io/qeps/qep-0003-repository-naming-and-types) · **v4**
```
````

For more than one QEP, use a list.
Add the status when it is anything other than `Accepted`:

````md
```{seealso}
**Related QEPs**

- [QEP-2: Standard GitHub Label Set and Labelling Policy](https://quantecon.github.io/qeps/qep-0002-standard-github-labels) · **v3**
- [QEP-9: An Example Proposal](https://quantecon.github.io/qeps/qep-0009-an-example-proposal) · **v0** · *Draft*
```
````

The rules:

- **The version is the QEP's `version` field.** Write `v0` for a QEP that has never been amended.
- **Do not record the `version-hash`.** It changes on every commit, including typo fixes.
- **Changing the version is a review, not a find-and-replace.** When a QEP is amended, re-read the page against it, update the page if needed, and only then change the number. The number says that the page has been checked against that version.
- **The QEP is the source of truth.** A manual page explains how to apply the decision and links to the QEP for the reasons. It does not restate the QEP's rules or copy its tables.
