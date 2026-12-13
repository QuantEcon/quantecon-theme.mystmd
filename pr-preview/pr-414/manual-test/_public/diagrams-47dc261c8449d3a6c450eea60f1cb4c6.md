---
title: Diagrams
subtitle: "A diagram is drawn into the page, so it takes the page's colours: it follows the reader from light to dark and back."
description: "Diagrams written as figures with the class diagram: the classes a diagram is drawn with, a link to a diagram, one diagram used twice, a figure that is not a diagram, and diagrams shown as images."
---

Draw a diagram as an SVG file, with the classes below in place of colours, and put it in a figure with the class `diagram`. Give the figure the same description as the SVG's `aria-label`, as its `alt`. The theme draws the SVG into the page, in a frame, and colours it for the reader's colour mode.

## The parts of a diagram

:::{figure} ../diagrams/parts.svg
:class: diagram
:label: fig-diagram-parts
:alt: The parts of a diagram. A shaded band groups three steps: someone else's step, your step and a step not settled yet, joined by a flow and by a dashed flow. Below the band, a command in a node is joined by a plain edge to a second node, which a flow with a point on it joins to a third.

Every class a diagram is drawn with. The shaded step is yours; the dashed one is not settled yet.
:::

| Class | Draws |
| --- | --- |
| `d-node` | a step someone else takes |
| `d-node-accent` | a step that is yours |
| `d-node-quiet` | a step that is not settled yet, often with a dashed outline |
| `d-band`, `d-band-label` | a shaded area that groups steps, and its label in capitals |
| `d-label`, `d-sub`, `d-mono` | a step's name, the line under it, and code |
| `d-flow`, `d-flow-dash`, `d-flow-label` | the path the work follows, a path taken only sometimes, and their label |
| `d-edge`, `d-edge-label` | a plain connection, and its label |
| `d-arrow`, `d-arrow-accent` | an edge's and a flow's arrowheads, in a `<marker>` |
| `d-dot`, `d-num` | a point on a path, and a step's number |

## Linking to a diagram

A diagram with a label is a figure like any other: [the parts of a diagram](#fig-diagram-parts) links to the one above.

## One diagram, twice

A page can show one diagram more than once. Each copy keeps its own arrowheads.

:::{figure} ../diagrams/reviewing-on-github.svg
:class: diagram
:alt: A suggestion block before and after you edit it. Before: GitHub fills the comment box with the draft's line, between an opening marker line and a closing marker line. After: you have replaced the draft's line with your corrected line, and both marker lines are unchanged.

A suggestion block, before and after you edit it.
:::

:::{figure} ../diagrams/reviewing-on-github.svg
:class: diagram
:alt: A suggestion block before and after you edit it, again.

The same suggestion block, a second time.
:::

## A figure that is not a diagram

A figure without the class `diagram` is an ordinary image, in its own colours.

:::{figure} ../images/suggestion-button.svg
:alt: GitHub's Insert a suggestion button: a square with a plus and a minus sign, in the comment box's toolbar.

The **Insert a suggestion** button, in the comment box's toolbar.
:::

## When a diagram is shown as an image

The theme shows a diagram as an ordinary image, in the colours it was drawn in, when it cannot draw it into the page: when the file is on another site, when it is larger than 256 KiB, when the theme cannot read its markup, or when it carries a stylesheet of its own. The two below were exported by drawing tools.

:::{figure} ../diagrams/exported-entity.svg
:class: diagram
:alt: Exported with an entity: Draft, then Review, in the drawing's own colours.

Exported with an entity its doctype declares, which the theme does not read.
:::

:::{figure} ../diagrams/exported-style.svg
:class: diagram
:alt: Exported with a stylesheet: Draft, then Review, in the drawing's own colours.

Exported with a stylesheet, whose rules would reach the whole page.
:::
