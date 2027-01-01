---
title: Translating QuantEcon lectures
short_title: Welcome
subtitle: "This manual describes how QuantEcon's lectures are translated and reviewed. It is for the translators and editors who review the translated editions."
description: "The process and procedures for the translators and editors who review the translated editions of QuantEcon's lectures."
date: 2026-10-23
---

QuantEcon writes its lecture series in English and publishes them in other languages too. QuantEcon's translation engine, action-translation, drafts each translation. Translators and editors who are native speakers of the language then review it on GitHub, one lecture at a time.

## Start here

If you are new, read these four pages in order.

::::{grid} 1 2 2 2
:class: path
:::{card} How an edition is built
:link: how-it-works.md
The two phases of an edition, and why your review matters.
:::
:::{card} Access and set-up
:link: getting-started.md
Your GitHub account, the invitation and where to find your work.
:::
:::{card} How a review round works
:link: review-round.md
One lecture, from draft to merge to the next draft.
:::
:::{card} Reviewing on GitHub
:link: reviewing-on-github.md
How to suggest changes and approve, step by step.
:::
::::

## The two phases

An edition is built in two phases.

- **Initial translation.** Lectures are drafted and reviewed one at a time, and each review improves the engine before the next lecture is drafted. Most of this manual describes this phase.
- **Sync.** Once the edition is complete, changes to the English lectures reach it as sync pull requests. The review process for this phase is still being designed.

See [How an edition is built](how-it-works.md).

:::{admonition} Review by hand
:class: rule
Make every suggestion yourself, without AI tools or machine translation. Your corrections are the human reference we use to grade the engine, so they must come from you. See [Review by hand](https://quantecon.github.io/project-translation/review-by-hand.html).
:::

## Languages

Each language has its own page for its terms, house style and open questions. The pages for Japanese, Malayalam and Simplified Chinese are ready. Pages for the other languages are to come.

::::{grid} 2 2 3 5
:::{card} 日本語
:link: https://quantecon.github.io/project-translation/languages/ja.html
**Japanese**

Initial translation, starting
:::
:::{card} മലയാളം
:link: https://quantecon.github.io/project-translation/languages/ml.html
**Malayalam**

Initial translation
:::
:::{card} Français
**French**

Published, review under way

Page to come
:::
:::{card} 简体中文
:link: https://quantecon.github.io/project-translation/languages/zh-cn.html
**Simplified Chinese**

Published
:::
:::{card} فارسی
**Persian**

Published

Page to come
:::
::::

[Languages](https://quantecon.github.io/project-translation/languages/index.html) lists every edition, with its website and its phase.

## How to use this manual

- Read the general pages once. They describe the process for every language.
- Keep your language page open while you review. It holds the terms and house style for your language.
- Check your edition's `REVIEWING.md`, where it has one, to see which lecture comes next. The Japanese edition has one: [REVIEWING.md](https://github.com/QuantEcon/lecture-python-programming.ja/blob/main/REVIEWING.md). Where it differs from this manual, follow this manual.
- Check unfamiliar words in [Vocabulary](vocabulary.md).

## In development

This manual is in development, and its pages change as the process settles. Every page shows the date it was last updated, and [What's changed](changes.md) lists the changes, newest first.

If something here is unclear or seems wrong, mention \@mmcky on your current pull request or issue.
