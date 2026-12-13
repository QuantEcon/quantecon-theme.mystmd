---
title: Reference blocks
subtitle: "Tables, definitions, code, keys, quotations and maths: the blocks a reference page is built from."
description: "Tables, a definition list, code blocks, inline code, keys, a block quote, an epigraph and formulas, each written in stock MyST."
---

## Tables

A table that is wider than the text scrolls sideways inside its own frame, so the rest of the page stays still.

| What | Where | Use it for |
| --- | --- | --- |
| English lectures (upstream) | `QuantEcon/lecture-python-programming`, `QuantEcon/lecture-python-intro` | Issues about errors in the English. See [Errors in the English](https://quantecon.github.io/project-translation/errors-in-the-english.html). |
| Python Programming editions (downstream) | `QuantEcon/lecture-python-programming.ja`, `QuantEcon/lecture-python-programming.zh-cn` | Review pull requests and follow-up issues. |
| action-translation | `QuantEcon/action-translation` | The engine. Glossary reviews, and some questions about terms, happen here. |
| Glossaries | `glossary/fa.json`, `glossary/ml.json` | One file per language, with the terms the engine uses. |

A table with a title has its caption above the frame.

```{list-table} The sections of a review pull request's description
:header-rows: 1
:label: tbl-pr-sections

* - Section
  - What it holds
  - What you do
* - For the reviewer
  - What we ask of you in this round
  - Read it first.
* - New since the last draft
  - What the last review changed in the engine, and where those changes show in this lecture
  - Check that those lines read well.
* - Provenance
  - Technical details of how the draft was made
  - Skip it.
* - Left as generated for you to call
  - Lines we were unsure of, left as the engine wrote them
  - Decide each one.
```

## Definitions

When you raise something on a pull request, start with the word that says why.

Meaning
: The draft says something different from the English.

Term
: A term is wrong, differs from the glossary, or is written in two ways.

Preference
: The draft is correct, but a native writer would put it differently.

  Preferences are welcome. Mark them as preferences, so that we can tell them from corrections.

Question
: You are not sure. Leave the line as it is, and ask.

## Code

The engine translates the comments in a code cell and leaves the code as it is.

```python
import numpy as np

# Generate 200 random numbers
x = np.random.standard_normal(200)
print("Mean:", x.mean())
```

You do not need Git to review. If you want to read a lecture's history on your own computer, these commands show every change to one lecture file:

```bash
git clone https://github.com/QuantEcon/lecture-python-programming.ja
cd lecture-python-programming.ja
git log --oneline -- lectures/python_by_example.md
```

A code block can name its file and number its lines:

```{code-block} python
:filename: lectures/python_by_example.md
:linenos:
:emphasize-lines: 2
:caption: A code cell with its comment translated into Japanese.
import numpy as np
# 200 個の乱数を生成する
x = np.random.standard_normal(200)
```

Inline code keeps its frame inside a sentence, and a long path breaks onto the next line rather than widening the page: `https://github.com/QuantEcon/lecture-python-programming.ja/blob/main/lectures/python_by_example.md`. The glossary for Malayalam is [`glossary/ml.json`](https://github.com/QuantEcon/action-translation/blob/main/glossary/ml.json).

## Keys

To insert a suggestion from the keyboard, press {kbd}`Ctrl`+{kbd}`G`, or {kbd}`Command`+{kbd}`G` on a Mac.

## Quotations

Write a one-line summary that mentions \@mmcky when you submit your review, for example:

> Review complete. \@mmcky, this is ready to merge.
>
> I left two questions as comments, on lines 48 and 112.

An epigraph is a quotation with its source under it:

:::{epigraph}
QuantEcon writes its lecture series in English and publishes them in other languages too.

-- From [Translating QuantEcon lectures](../index.md), this manual's first page
:::

## Maths

A formula is set as it is in the lecture, inline, as in $\beta \in (0, 1)$, or on a line of its own:

$$
v(x) = \max_{c} \{ u(c) + \beta v(x - c) \}
$$

Check that a translated formula matches the English one symbol for symbol.

---

A thematic break, like the one above, separates a page's closing note from its sections.
