---
title: Cards
subtitle: "A card holds a short passage, and often a link. A grid sets cards side by side, and a grid with the class path is a reading path: pages to read in order."
description: "Cards written as MyST cards, with a header and a footer, a class, and a link to a page, a site or a file; reading paths, one with a step that has no page; and cards inside a list, a callout, a tab, a dropdown and a div."
---

Write a card with the `card` directive, and set cards side by side in a `grid`. The home page's start-here list and its language cards are written this way.

## A card's parts

A card can open with a header and close with a footer, written as the card's `header` and `footer` options.

:::{card} Review by hand
:header: Rule
:footer: For every review round
:class: featured
:link: https://quantecon.github.io/project-translation/review-by-hand.html
Make every suggestion yourself, without AI tools or machine translation.
:::

They can also be written in the card's text, above `^^^` and below `+++`.

:::{card} Glossaries
Reference
^^^
One file for each language, with the terms the engine uses.
+++
Updated after each review
:::

A card that links to a file opens the file in a new tab.

:::{card} The suggestion button
:link: ../images/suggestion-button.svg
The button in GitHub's review box that inserts a suggestion.
:::

## Reading paths

A grid with the class `path` is a reading path: its cards are steps, numbered in order. A step whose page is still to come has no link.

::::{grid} 1 2 3 3
:class: path
:::{card} How an edition is built
:link: ../how-it-works.md
The two phases of an edition.
:::
:::{card} Your language's page
Its terms and house style. Page to come.
:::
:::{card} How a review round works
:link: ../review-round.md
One lecture, from draft to merge.
:::
::::

A card with the class `path` is not a step: only a grid's class makes a path.

:::{card} Vocabulary
:class: path
:link: ../vocabulary.md
The words this manual uses.
:::

A grid inside a step is a grid of cards, not more steps.

::::::{grid} 1
:class: path
:::::{card} Find your edition
Each edition has a repository of its own.

::::{grid} 2
:::{card} 日本語
**Japanese**
:::
:::{card} 简体中文
**Simplified Chinese**
:::
::::
:::::
::::::

## Cards inside other blocks

A card, and a reading path, inside a list, a callout, a tab, a dropdown or a div stands apart from the text and the cards around it.

1. **In a list.** A list item's blocks stand apart.

   :::{card} First card in a list
   Its text.
   :::

   :::{card} Second card in a list
   Its text.
   :::

   ::::{grid} 1 2 2 2
   :class: path
   :::{card} First step in a list
   Its text.
   :::
   :::{card} Second step in a list
   Its text.
   :::
   ::::

::::::{note}
A callout's blocks stand apart.

:::{card} First card in a callout
Its text.
:::

:::{card} Second card in a callout
Its text.
:::

::::{grid} 1 2 2 2
:class: path
:::{card} First step in a callout
Its text.
:::
:::{card} Second step in a callout
Its text.
:::
::::
::::::

::::::{tab-set}
:::::{tab-item} In a tab
A tab's blocks stand apart.

:::{card} First card in a tab
Its text.
:::

:::{card} Second card in a tab
Its text.
:::

::::{grid} 1 2 2 2
:class: path
:::{card} First step in a tab
Its text.
:::
:::{card} Second step in a tab
Its text.
:::
::::
:::::
::::::

::::::{dropdown} In a dropdown
:open:
A dropdown's blocks stand apart.

:::{card} First card in a dropdown
Its text.
:::

:::{card} Second card in a dropdown
Its text.
:::

::::{grid} 1 2 2 2
:class: path
:::{card} First step in a dropdown
Its text.
:::
:::{card} Second step in a dropdown
Its text.
:::
::::
::::::

::::::{div}
A div's blocks stand apart.

:::{card} First card in a div
Its text.
:::

:::{card} Second card in a div
Its text.
:::

::::{grid} 1 2 2 2
:class: path
:::{card} First step in a div
Its text.
:::
:::{card} Second step in a div
Its text.
:::
::::
::::::
