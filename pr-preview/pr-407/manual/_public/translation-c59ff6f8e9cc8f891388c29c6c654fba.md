# Translating Lectures

This page documents the workflow for translating lectures and other content on the website.

Several lecture series keep their translations in step automatically: a machine translation is proposed as a pull request, and a person reviews it.
See {ref}`team/translation:automation` for how that is produced, and the two sections below for how to review it.

(team/translation:process)=
## Translation process

Before beginning the translation, please ensure you have read the style guide and the relevant wiki page of the lecture repository.

During the translation process, please keep the following in mind:

1. Read through the original English version and check that the Chinese version 
is consistent with the original.
2. Note definitions, names, or terminologies that should have consistent 
translations across all lectures in the lecture’s glossary (e.g., 
[Glossary for Chinese Version of Undergraduate Lecture Series](https://github.com/QuantEcon/lecture-intro.zh-cn/wiki/Glossary)).
3. Verify that graphs and their captions are translated correctly in the 
lecture. Information on translating graphs can be found on the wiki page of the 
lecture repository (e.g., [Graph Translation for Chinese Version of Undergraduate Lecture Series](https://github.com/QuantEcon/lecture-intro.zh-cn/wiki/Matplotlib-Figure-Translation-Tools)).
4. Ensure that code comments are translated.
5. Address any language-specific issues in the translation, such as the use of 
Chinese characters in the code, word choice, or Chinese punctuation.
6. Open an issue in the lecture repository if you have suggestions that 
may benefit others and prompt discussion.
7. Consider improvements to the lecture content, such as adding explanations, 
examples, or exercises, or enhancing code efficiency and readability. 
Note these changes in the pull request (PR), and if they are accepted, 
synchronize the updates with the original English version.
8. For names, please use Chinese name (English name) format (e.g., 亚当斯密 (Adam Smith)).
9. For links that are not accessible from the target region, please provide an 
alternative link or open an issue if there is no quality replacement.

## Translation review

After completing the translation, please open a PR in the lecture repository. The PR will be reviewed by the maintainers.

If any improvements are suggested, the maintainers will leave comments on the PR. Please address these comments and push the updates to the PR. If no issues are found, the maintainers will merge the PR.

We hope the translation process remains collaborative. If you have any questions or suggestions, feel free to open an issue in the lecture repository or contact the maintainers.

(team/translation:automation)=
## Automated translation sync

Translations are kept in step with the English lectures by
[action-translation](https://github.com/QuantEcon/action-translation), a GitHub Action and command-line
tool that translates MyST Markdown with Claude.

The action has three modes:

| Mode | Runs when | What it does |
|---|---|---|
| **Sync** | A pull request is merged into `main` of the English source repository | Translates the sections that changed and opens a pull request in the translation repository |
| **Review** | A translation pull request is opened | Posts an AI quality review with scores and suggestions |
| **Rebase** | A translation pull request is merged | Rebases the other open translation pull requests, reusing translations of unchanged sections |

It is set up in the source repository, with one workflow per target language, such as
`.github/workflows/sync-translations-zh-cn.yml`.
The workflow reads two repository secrets, `ANTHROPIC_API_KEY` and `TRANSLATION_PAT`.

```{important}
The pull requests this opens are machine translations.
A person still reviews each one against the checklist in {ref}`team/translation:process`
before it is merged.
```

### When a sync did not run

Comment `\translate-resync` on the merged pull request in the source repository to run the sync again.
This is always needed for a pull request merged from a fork, because a fork's workflow runs get no secrets.

Two limits apply:

- The command is accepted only from an owner, a member of the organization or a collaborator on the
  repository. From anyone else it does nothing.
- A resync translates the files as they were when the pull request merged. If a later pull request has
  changed the same files, the resync would bring back the older text, so bring the file up to date with `translate forward` instead.

### The `translate` command

The same repository ships a command-line tool for jobs the action does not do on its own:

| Command | Use it to |
|---|---|
| `translate status` | Check whether a translation has drifted from its source. Uses no LLM |
| `translate forward` | Bring a drifted file back in line by translating it again in full |
| `translate backward` | Find improvements made in a translation that are worth bringing back to the English source |
| `translate review` | Walk through those suggestions and open GitHub issues for them |
| `translate init` | Translate a whole lecture series from scratch |
| `translate setup` | Scaffold a new translation repository |
| `translate doctor` | Health-check a translation repository |
| `translate headingmap` | Build the heading maps that match sections across languages. Uses no LLM |

```{seealso}
The [action-translation documentation](https://github.com/QuantEcon/action-translation/tree/main/docs/user)
has the quickstart, the full action and CLI references, and tutorials for adding a language or
recovering a drifted repository.
```
