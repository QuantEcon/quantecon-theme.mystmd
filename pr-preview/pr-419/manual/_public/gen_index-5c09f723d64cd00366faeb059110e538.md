# Adding index entries

To add entries to the index, they must be manually specified within the `md` files.

There are two ways to add an entry: [](#style:index:inline) and [](#style:index:directive).

(style:index:inline)=
## Inline

Use the `{index}` role to add words to the index exactly as they appear in the text.

For example, to index an occurrence of "Bellman equation" within a paragraph, wrap the words in the role:

```
This is an example of adding the {index}`Bellman equation` to the index of a document
```

(style:index:directive)=
## Directives

```{note}
In MyST, an `index` directive takes a single entry.
To add several entries at one place, use one directive per entry.
```

Directives are useful when adding more complex arrangements to an index (such as nested entries) in addition
to times when using the inline syntax reduces readability of the `md` file. 

The directive attaches itself to the position of the next paragraph in the file. 

Adding a simple item to the index can be done by writing:

````
```{index} single: Bellman equation
```
````

However more complex arrangements can also be specified, such as

````
```{index} single: Dynamic programming; Bellman equation
```
````

This would add `Bellman equation` (with its associated page reference) underneath `Dynamic programming` in the index.

## Additional info

Additional documentation is in the [Sphinx documentation for the `index` directive](https://www.sphinx-doc.org/en/master/usage/restructuredtext/directives.html#index-generating-markup).

```{note}
Index entries are case-sensitive: "Bellman equation" and "Bellman Equation" are two different entries,
so use the same capitalization every time.
```