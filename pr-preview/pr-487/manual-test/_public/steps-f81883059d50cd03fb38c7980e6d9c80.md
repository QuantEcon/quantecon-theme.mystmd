---
title: Step lists
subtitle: "A step list is a procedure: steps you take in order. Each step has a numbered marker, and a line joins the markers from the first step to the last."
description: "A procedure written as a step list, an ordered list inside a div with the class steps: titled steps, lists inside a step, a step in several paragraphs, a command and a table inside a step, and a procedure that continues after a note."
---

Write a procedure as an ordered list inside a `div` with the class `steps`. Open each step with what to do, in bold: it is set on a line of its own, as the step's title, and the rest of the step explains it.

## After your review

When your review raises questions, they come to you on a follow-up issue in your edition's repository.

:::{div}
:class: steps
1. **\@mmcky posts the questions.** They are numbered. Each question gives the options, the line numbers concerned and our guess.
2. **You answer by number, in one comment.** One word for each question is often enough. Partial answers are welcome.
3. **\@mmcky reads your answers back.** The reply restates your answers and says what will be done with each one. If anything in it is wrong, say so.
4. **\@mmcky closes the issue.** The closing comment says where each answer went: a glossary entry, a rule or an engine release.
:::

## When a term is new to you

A list inside a step keeps its own markers and its own numbers.

:::{div}
:class: steps
1. **Read the English closely.** Read the sentence, and the one before it.
2. **Look the term up.** Check these in order, and stop when you are sure:
   1. the glossary for your language;
   2. a dictionary or a textbook;
   3. a colleague who knows the subject.

   Do not ask an AI assistant or use machine translation.
3. **Ask if you are still unsure.** Leave the line as it is, and raise a question on the pull request. A good question says:
   - which line it is about;
   - what the options are;
   - which one you would choose, and why.
:::

## How a sync pull request is made

A step can run to more than one paragraph.

:::{div}
:class: steps
1. **A change to the English is merged.** Someone opens a pull request that changes a lecture in the English source repository. Nothing happens until that pull request is merged into the main branch.
2. **action-translation finds what changed.** It divides the lecture into sections at its headings and compares the old English with the new.

   To find the same section in your edition, it uses the heading map: the `translation:` block at the top of each translated lecture, which pairs each English heading with its translation.
3. **It translates only the changed sections.** Sections whose English did not change stay exactly as they are. A new lecture is translated in full.
:::

## A step with a command or a table

A step can show a command to run, or a table, between its paragraphs.

:::{div}
:class: steps
1. **Copy the repository.** In a terminal, run:

   ```bash
   git clone https://github.com/QuantEcon/lecture-python-programming.ja
   ```

   Then open the folder it makes.
2. **Find your glossary.** Each language has a file of its own:

   | Language | File in `glossary/` |
   | --- | --- |
   | Persian | `fa.json` |
   | Malayalam | `ml.json` |

   Open the file for your language.
:::

## A procedure that continues after a note

A procedure can stop for a note and then continue. Its numbers carry on from where it stopped.

:::{div}
:class: steps
1. **Open Files changed.** On the pull request, click the **Files changed** tab. It shows the lecture file line by line.
2. **Choose a line.** Hover over the line you want to change, and click the blue **+** icon that appears beside it.
:::

:::{note}
To change several lines together, click the blue **+** beside the first line and drag down to the last one.
:::

:::{div}
:class: steps
3. In the comment box that opens, click **Insert a suggestion**. GitHub copies the line into the box. Change the text so that it reads as you want it.
4. **Start a review.** Click **Start a review**. Your comment is now pending: only you can see it until you submit the review.
:::
