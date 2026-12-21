---
title: Callouts
subtitle: "A callout sets a short passage apart from the text around it. The label at its start says what kind of passage it is: a note, a tip, a rule or a warning."
description: "Every kind of callout the manual uses, each written as a MyST admonition: note, tip, rule, warning, important, see also and a titled admonition."
---

Each section below shows one kind of callout. The label at the start of a callout names its kind, so a callout needs a title only when the title says more than the label.

## Note

A note adds something you should know about the text around it.

:::{note}
The review process for sync pull requests is still being designed. Until it is ready, \@mmcky reviews and merges them.
:::

:::{note} No sync during initial translation
While your edition is in its initial translation, it receives no sync pull requests. Each lecture is drafted from the English as it is on the day it is drafted. Sync starts once the edition is complete. See [How a review round works](../review-round.md).
:::

## Tip

A tip is advice that makes the work easier.

:::{tip}
Read the whole lecture in the preview first, then make your suggestions on the pull request.
:::

:::{tip} If in doubt, ask
A question that turns out to be unnecessary takes a minute to answer. A wrong change made with confidence costs more, because the engine may learn it. A question is never wasted.
:::

## Rule

A rule is policy. Every reviewer follows it.

:::{admonition} Do not use AI tools
:class: rule
:label: rule-no-ai
Do not use AI tools at any point in your review. That means no chat assistants, no machine translation, no Copilot on GitHub and no translate feature in your web browser.

Dictionaries, textbooks, the glossary and colleagues are all fine. See [Review by hand](https://quantecon.github.io/project-translation/review-by-hand.html).
:::

If you used an AI tool by mistake, say so on the pull request. The [rule above](#rule-no-ai) still applies to the rest of your review.

A callout of another kind with the class `rule` is a rule too. With no title of its own, its label alone names it.

:::{warning}
:class: rule
Do not approve a pull request whose preview you have not read.
:::

## Warning

A warning names a step that is easy to get wrong.

:::{warning}
Do not merge a review pull request yourself, even when GitHub shows you the button. \@mmcky merges each one, because each merge is tied to a change in the engine.
:::

## Important

An important callout is something you must not miss.

:::{important}
Choose **Approve** even when you have made many suggestions. On a review pull request, your approval means that your review is complete.
:::

## See also

A see-also callout points to other pages.

:::{seealso}
- [Reviewing on GitHub](../reviewing-on-github.md), for how to suggest a change to a line.
- [Vocabulary](../vocabulary.md), for the words this manual uses.
:::

## A titled admonition

An admonition with a title and no kind is drawn plainly, with its title and no label.

:::{admonition} Where to ask
Ask on the line your question is about, in a plain comment with no suggestion in it. For a remark about the whole lecture, write it in your summary when you submit, or on the **Conversation** tab.
:::

An admonition with a kind as its class is drawn as that kind, with its own title.

:::{admonition} Keep your suggestions in one review
:class: tip
Next to **Start a review** there is a **Comment** button. It posts a single comment at once, and GitHub sends a notification for each one. Use **Start a review** instead, so that all your suggestions arrive together when you submit.
:::

## A callout that opens

A callout with the class `dropdown` shows only its title until you open it.

:::{note} When sync starts
:class: dropdown
Once an edition is complete and runs on a stable release of the engine, sync pull requests carry later changes from the English lectures to it. See [How a review round works](../review-round.md).
:::

An admonition with no title and no kind opens from a row labelled "Details".

:::{admonition}
:class: dropdown
The engine's version is in the first line of each draft's front matter.
:::

## Other kinds

MyST has five more kinds of admonition. Each is drawn in the family closest to it: a hint as a tip, and the others as a warning.

:::{hint}
Keep the draft's wording where it is correct. Change only what is wrong.
:::

:::{caution}
Keep each formatting mark in your suggestion, in its place in the line.
:::

:::{attention}
Your pending comments are visible only to you until you submit the review.
:::

:::{danger}
A wrong change made with confidence can teach the engine a mistake.
:::

:::{error}
If a change \@mmcky made for you is wrong, say so, and your version is restored.
:::

## A callout inside another

A callout inside another keeps the look of its own kind: a note inside a rule, and a tip inside an important callout.

::::{admonition} Read the preview
:class: rule
Read the whole lecture in the preview before you approve, not only the changed lines.

:::{note}
The preview is rebuilt each time the pull request changes.
:::
::::

::::{important}
Approve only once each of your suggestions has an answer.

:::{tip}
Hide the resolved conversations to see what is still open.
:::
::::
