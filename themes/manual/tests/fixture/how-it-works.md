---
title: How an edition is built
subtitle: "An edition is a translated copy of an English lecture series. It is built in two phases: an initial translation, reviewed one lecture at a time, and then sync, which carries later changes to the English lectures into the edition."
description: "What an edition is, the two phases it passes through, and what your review of each lecture produces."
date: 2026-10-05
---

## What an edition is

QuantEcon publishes several lecture series in English. An edition is a translated copy of one series in one language. Each edition has its own repository on GitHub and its own website.

For example, the Japanese edition of *Python Programming for Economics and Finance* is in [QuantEcon/lecture-python-programming.ja](https://github.com/QuantEcon/lecture-python-programming.ja). Its English source is [QuantEcon/lecture-python-programming](https://github.com/QuantEcon/lecture-python-programming). Changes flow from the English repository, upstream, to the editions, downstream. [Languages](https://quantecon.github.io/project-translation/languages/index.html) lists every edition.

In the initial translation, each lecture starts as a machine translation by QuantEcon's translation engine, [action-translation](https://github.com/QuantEcon/action-translation). Reviewers who are native speakers of the language then correct it. See [How action-translation works](https://quantecon.github.io/project-translation/action-translation.html) and [Who does what](https://quantecon.github.io/project-translation/roles.html).

## Two phases

:::{figure} diagrams/how-it-works.svg
:class: diagram
:alt: The two phases of an edition. Initial translation: @mmcky drafts a lecture with the latest engine release, you review it by hand and approve it, and after the merge @mmcky improves the engine from your review before the next lecture is drafted. When every lecture has been merged, the edition moves to sync: a change to an English lecture is merged upstream, the engine opens a sync pull request, and the review of sync pull requests is still being designed.

The two phases of an edition. In the initial translation, each lecture passes through the loop once: \@mmcky merges your reviewed lecture and improves the engine before the next lecture is drafted. The shaded step is yours. When every lecture has been merged, the edition moves to sync. The review step for sync pull requests is dashed because it is still being designed.
:::

### Initial translation

In the first phase, the edition is built one lecture at a time. \@mmcky drafts a lecture with the latest release of action-translation and opens a review pull request. A reviewer reviews the lecture, approves the pull request and mentions \@mmcky, and \@mmcky merges it. Any questions that the review raises are posted on a follow-up issue. Before the next lecture is drafted, \@mmcky improves the engine from the review and checks the improved engine against the merged lecture. Until a lecture is merged, it is a draft.

Each lecture is one round. See [How a review round works](review-round.md).

### Sync

Once the edition is complete, with every lecture merged, it moves to the sync phase. From then on, each time a change to an English lecture is merged, action-translation translates the change and opens a sync pull request in the edition's repository. Before this phase, changes to the English lectures do not reach the edition automatically.

The review process for sync pull requests is still being designed. See [Sync reviews](https://quantecon.github.io/project-translation/sync-reviews.html).

The French, Simplified Chinese and Persian editions were published before the review rounds began, and sync pull requests already reach them.

## Why one lecture at a time

The engine learns from each review, but a correction reaches only the lectures drafted after it. If every lecture were drafted at once, each draft would repeat the same errors, and you would make the same correction in every lecture.

When lectures are drafted one at a time, each draft starts from everything the earlier reviews taught the engine. Your review of one lecture improves the next.

## Why human review matters

Machine translation can read fluently and still say something different from the English. A sentence can be smooth and grammatical, and still reverse the meaning, drop a condition or use the wrong term. Errors like this need a careful reader who knows both languages.

You also judge what only a reader of the language can judge: whether a term is the one your readers know, and whether the wording suits a textbook.

## What your review produces

Each review produces three things.

- **A correct lecture.** Your suggestions are applied to the lecture, and readers of the edition read your version.
- **A better engine.** Your corrections become glossary entries, rules or automatic checks in the engine, so later drafts in your language need fewer corrections.
- **A reference version.** The merged lecture becomes a reference version. Later versions of the engine are checked against it.

See [How your review is used](https://quantecon.github.io/project-translation/how-reviews-are-used.html).
