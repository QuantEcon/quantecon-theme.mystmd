---
title: Computation
---

## Code

```python
def f(x):
    return 2 * x  # double it
```

```julia
f(x) = 2x
```

% Every kind of token the book's grammars emit, each in its colour, with a
% string inside an interpolation, a type inside a doc tag and emphasised
% lines, which the book draws only in a block with line numbers
% (tests/e2e: "code tokens").

```{code-block} python
:linenos:
:emphasize-lines: 1-5
@cache
class Model(Base):
    def step(self, x=1.0):
        # TODO: vectorise
        unit = f"{self.units['x']}"
        return f"{x} is {None}" if x else True
```

```shell
#!/usr/bin/env bash
echo "$HOME" | grep -E '^/' && exit 0
```

```javascript
/** @param {string} s */
const ok = (s) => /^q(uant)?econ$/i.test(s);
```

```yaml
- name: "{{ title }}"
  tags: !!set {}
```

```latex
See \url{https://quantecon.org}.
```

```r
#' Doubles `x`: \code{fit(x)}
fit <- function(x) 2 * x
```

See {prf:ref}`thm-banach`.
