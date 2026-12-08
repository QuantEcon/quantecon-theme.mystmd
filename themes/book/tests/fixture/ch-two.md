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

% Every kind of token the book's grammars emit, each in a Manuscript colour
% (tests/e2e: "code tokens").

```python
@cache
class Model(Base):
    def step(self, x=1.0):
        # TODO: vectorise
        return f"{x} is {None}" if x else True
```

```shell
#!/usr/bin/env bash
echo "$HOME" | grep -E '^/' && exit 0
```

```javascript
const re = /^q(uant)?econ$/i;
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
