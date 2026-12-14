# Linking documents

## Referencing another lecture

To add a link to another document in the same lecture series you can use standard markdown links. 

Here is an example link:

```md
[another document](figures)
```

which will render as: [another document](figures). 

In many cases it can be useful to automatically use the title of the referenced page.

In this case then you should leave the `title text` field blank such as:

```md
[](figures)
```

which will render as: [](figures). 

(styleguide:doclinks:sections)=
## Referencing a section, figure or equation

A Markdown link points at a whole page.
To point at one place inside a page, give that place a **label** and refer to the label.

Put the label on the line directly above the heading:

```md
(styleguide:doclinks:sections)=
## Referencing a section, figure or equation
```

Then refer to it with the `{ref}` role, from any page in the same lecture series:

```md
{ref}`styleguide:doclinks:sections`
```

which will render as: {ref}`styleguide:doclinks:sections`.

As with page links, leaving the text out uses the heading as the link text.
To set your own text, put the label in angle brackets:

```md
{ref}`the section on labels <styleguide:doclinks:sections>`
```

which will render as: {ref}`the section on labels <styleguide:doclinks:sections>`.

A few rules:

- **A label must be unique across the whole lecture series**, not just the page.
  Prefixing it with the file name, as in `styleguide:doclinks:sections`, keeps it unique.
- **Link to a label, not to a heading's text.** A label survives the heading being reworded or the section
  moving to another page. A link such as `[text](page.md#some-heading)` does not.
- **Never rename a label without searching for its uses.** A `{ref}` to a missing label is a build warning,
  and our builds treat warnings as errors.

Figures, tables and equations take labels too, through the `name` or `label` option of their directive:

| Target | Give it a label with | Refer to it with |
|---|---|---|
| Section | `(my-label)=` above the heading | `` {ref}`my-label` `` |
| Figure or table | `:name: my-label` | `` {ref}`my-label` ``, or `` {numref}`my-label` `` for "Fig. 3" |
| Equation | `:label: my-label` | `` {eq}`my-label` `` |

## Referencing a lecture in a different lecture series

```{warning}
To reference a document in a different lecture series the repo needs to have `intersphinx` 
configured in `_config.yml`. Please consult the development team.
```

Documents in another lecture series can be referenced using `{doc}` links. 

For example, a lecture repository sets up intersphinx in `_config.yml` as below to provide
linking to the [](xref:intro#intro). 

```yaml
intersphinx_mapping: 
    intro: 
    - "https://intro.quantecon.org/"
    - null
```

To set up a link you can use:

```md
{doc}`this lecture on linear equations<intro:linear_equations>`
```

which will render as: [this lecture on linear equations](xref:intro#linear_equations).

```{note}
The `intro:` is an important part of the link. It is determined by the `_config.yml` settings
for intersphinx, so you may need to review `_config.yml` to understand what link stub to use. 
```

In many cases it can be useful to automatically use the title of the referenced page.

This can be done by just specifying the link such as:

```md
{doc}`intro:linear_equations`
```

which will use the full title of the lecture: [](xref:intro#linear_equations).

```{tip}
You will note the latter link doesn't include the `<` and `>` brackets. 
```

## Using lecture titles in `{doc}` references

Prefer the auto-fill forms shown above — leaving the link text empty so the build inserts the referenced lecture's title automatically:

```md
[](ar1_bayes)
```

```md
{doc}`intro:linear_equations`
```

This keeps the link text in sync if a lecture is renamed and avoids generic placeholder text like "this quantecon lecture". If you do need custom link text, use the actual lecture title rather than generic phrasing.

## Standard `intersphinx` definitions

The standard `intersphinx` definitions are:

| Prefix | Lecture series |
|------|----------------|
| programming | https://python-programming.quantecon.org/ |
| intro | https://intro.quantecon.org/ |
| intermediate | https://python.quantecon.org/ |
| advanced | https://python-advanced.quantecon.org/ |
| jax | https://jax.quantecon.org/ |

