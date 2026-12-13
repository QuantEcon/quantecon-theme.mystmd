(styleguide:code)=
# Code

Our convention is to follow [PEP 8](https://peps.python.org/pep-0008/) unless there is a good reason to do otherwise. 

One good reason is to get closer to mathematical notation in a given lecture. 

Hence it's fine to use capitals for matrices, etc.

Operators are typically surrounded by spaces, as in `a * b` and `a + b`, but we write `a**b` for $a^b$.

## Variable naming conventions

### Unicode variable names

**Prefer Unicode symbols for Greek letters commonly used in economics:**

- Use `α` instead of `alpha`
- Use `β` instead of `beta` 
- Use `γ` instead of `gamma`
- Use `δ` instead of `delta`
- Use `ε` instead of `epsilon`
- Use `σ` instead of `sigma`
- Use `θ` instead of `theta`
- Use `ρ` instead of `rho`

This makes the code more readable and closer to mathematical notation used in economic literature.

**Example:**
```python
# ✅ Preferred: Unicode variables
def utility_function(c, α=0.5, β=0.95):
    """CRRA utility function with discount factor."""
    return (c**(1-α) - 1) / (1-α) * β

# ❌ Avoid: Spelled-out Greek letters  
def utility_function(c, alpha=0.5, beta=0.95):
    """CRRA utility function with discount factor."""
    return (c**(1-alpha) - 1) / (1-alpha) * beta
```

```{admonition} Guiding principle
:class: tip
QuantEcon lectures should run in a base installation of Anaconda Python.
```

Any packages (that are not included in Anaconda) need to be installed at the top of the lecture,
in their own standalone code cell — kept separate from the imports cell that follows.

An example:

````md
In addition to what's in Anaconda, this lecture will need the following libraries:

```{code-cell} ipython3
---
tags: [hide-output]
---
!pip install quantecon
!pip install --upgrade yfinance
```
````

In the example above we install the `quantecon` and `yfinance` packages. 

We use `tags: [hide-output]` as the output is not central to the lecture. 

See [`stats_examples.md`](https://github.com/QuantEcon/lecture-python.myst/blob/main/lectures/stats_examples.md)
for a lecture that follows this convention.

There are a couple of exceptions to this guideline.

- when the software involves specific configuration for the hardware (e.g. GPU computing), or
- if additional software needs to be installed on your system via `apt` or some other binary source.

(styleguide:code:docstrings)=
## Docstrings

**Keep docstrings to one line.** Every line of a code cell costs vertical space, most of all in the PDF, and the surrounding text already explains what the function does.

Where the parameters need describing, use inline comments in place of `Parameters` and `Returns` sections:

```python
def AR1_simulate_future(
    ar1: AR1,                 # AR(1) parameters (ρ, σ, y0, T0, T1)
    y_T0: float,              # value of the process at time T0
    key: jax.Array,           # JAX random key
    N: int = 10,              # number of paths to simulate
):
    """Simulate N paths of the AR(1) process for T1 periods."""
    ...
```

For a minor function, the one-line docstring alone is enough.

## JAX

```{seealso}
Guidance on when a lecture should use JAX, how to write idiomatic JAX, and how to
convert existing Numba code lives on its own page — see {ref}`JAX <styleguide:jax>`.
```

(styleguide:code:numpy-random)=
## NumPy random number generation

**Use `np.random.default_rng()` (the `Generator` API) instead of the legacy `np.random.*` functions.**

NumPy treats the old functions (`np.random.seed`, `np.random.randn`, `np.random.rand`, etc.) as legacy and recommends the `Generator` API for new code. It mutates a single hidden global `RandomState`, which makes reproducibility fragile because state is shared across all code that touches `np.random`. The `Generator` API gives an explicit, local generator (using PCG64) that we pass around — the same direction JAX has taken with explicit PRNG state.

### Basic pattern

```python
import numpy as np

rng = np.random.default_rng(1234)   # create once, near the top of the cell
x = rng.standard_normal(100)        # draw from this rng only
u = rng.uniform(0, 1, size=(3, 3))
```

Create `rng` **once** in the natural flow of a lecture and reuse it across subsequent cells. In **self-contained exercise solutions**, define a local `rng` at the top of each solution block.

### Migration cheat sheet

| Legacy (avoid)                       | Generator (preferred)                  |
| ------------------------------------ | -------------------------------------- |
| `np.random.seed(s)`                  | `rng = np.random.default_rng(s)`       |
| `np.random.randn(n)`                 | `rng.standard_normal(n)`               |
| `np.random.randn(m, n)`              | `rng.standard_normal((m, n))`          |
| `np.random.rand(n)`                  | `rng.random(n)`                        |
| `np.random.rand(m, n)`               | `rng.random((m, n))`                   |
| `np.random.randint(a, b, size=n)`    | `rng.integers(a, b, size=n)`           |
| `np.random.uniform(a, b, size=n)`    | `rng.uniform(a, b, size=n)`            |
| `np.random.normal(μ, σ, size=n)`     | `rng.normal(μ, σ, size=n)`             |
| `np.random.beta(a, b, size=n)`       | `rng.beta(a, b, size=n)`               |
| `np.random.binomial(n, p, size=s)`   | `rng.binomial(n, p, size=s)`           |
| `np.random.choice(a, size=n)`        | `rng.choice(a, size=n)`                |
| `np.random.shuffle(x)`               | `rng.shuffle(x)`                       |
| `from numpy.random import randn`     | use `rng.standard_normal()` — don't import legacy functions |

```{note}
`rng.standard_normal` takes a **shape tuple** (e.g. `(m, n)`), unlike `np.random.randn(m, n)` which takes positional integers.
```

### Numba (`@njit` / `@jit`)

Numba supports `Generator` objects (since v0.56). Create the generator in Python-land and **pass it in** as an argument:

```python
# Before (legacy global state)
np.random.seed(1234)

@njit
def simulate(n):
    return np.random.randn(n)

result = simulate(100)

# After (explicit Generator)
rng = np.random.default_rng(1234)

@njit
def simulate(rng, n):
    return rng.standard_normal(n)

result = simulate(rng, 100)
```

### `@jitclass`

`Generator` objects cannot be stored as `@jitclass` attributes. Pass `rng` to methods that need it:

```python
@jitclass(firm_data)
class Firm:
    def __init__(self, s=10, S=100, μ=1.0, σ=0.5):
        self.s, self.S, self.μ, self.σ = s, S, μ, σ
        
    def update(self, x, rng):
        Z = rng.standard_normal()
        D = np.exp(self.μ + self.σ * Z)
        ...
      
rng = np.random.default_rng(1234)
firm = Firm()
firm.update(x, rng)
```

### Sampling inside `@jit(parallel=True)` loops

```{warning}
Numba's `Generator` support is **not thread-safe**. Do **not** call `rng.standard_normal()` (or any other `rng.*` method) from inside a `prange` loop in a `@jit(parallel=True)` function — concurrent threads sharing one generator will corrupt its internal state and silently produce wrong results.
```

This failure is silent and subtle: the code compiles, runs, and returns a plausible-looking answer. The two observable symptoms are that (1) the result is **not reproducible**, even with a fixed seed, because thread scheduling changes the stream of draws, and (2) the estimator is **far noisier** than it should be, because correlated and duplicated draws shrink the effective sample size. The `numba_ex_race` exercise in the [Numba lecture](https://python-programming.quantecon.org/numba.html) works through a full demonstration (added in [`lecture-python-programming#550`](https://github.com/QuantEcon/lecture-python-programming/pull/550)).

There are **two parallel-safe patterns**.

**Pattern 1 (default): draw the shocks outside the loop.** In almost every QuantEcon lecture the draws inside a simulation are IID shocks that don't depend on loop order, so you can generate them once in Python-land with `rng` and let `prange` simply index into the array:

```python
rng = np.random.default_rng(1234)

@njit(parallel=True)
def simulate(shocks, out):
    n = shocks.shape[0]
    for i in prange(n):
        out[i] = f(shocks[i])         # ✅ no RNG call inside prange

shocks = rng.standard_normal(1_000_000)   # drawn once, in Python-land
out = np.empty_like(shocks)
simulate(shocks, out)
```

This is the default because it is thread-safe, reproducible from a single seeded `rng`, and keeps the jitted body free of RNG state entirely. Use it whenever the shock arrays fit comfortably in memory.

**Pattern 2: legacy `np.random.*` inside the loop.** Numba gives each thread its **own** internal random state for the legacy API, so calls like `np.random.uniform()` inside a `prange` loop are thread-safe:

```python
@njit(parallel=True)
def mc_pi(n):
    count = 0
    for i in prange(n):
        u = np.random.uniform(0, 1)   # ✅ per-thread state under Numba
        v = np.random.uniform(0, 1)
        if u**2 + v**2 < 1.0:
            count += 1                # prange reduction — accumulated per thread
    return 4.0 * count / n
```

Use this when pre-drawing is impractical: memory-constrained settings where the full shock array would be several GB, or algorithms where the number of draws per iteration is data-dependent (e.g. rejection sampling in MCMC). Add a comment or `{note}` explaining why the draws are not lifted out, so a later migration pass doesn't "fix" the legacy call. The trade-off is reproducibility — unlike Pattern 1, the result is not controlled by a single seeded `rng`.

**Performance is workload-dependent — measure, don't assume.** Pattern 1 is often assumed faster, but at large sample sizes Pattern 2 can win substantially: pre-drawing generates its arrays on a single thread and allocates memory proportional to the number of draws, while in-loop legacy draws are spread across all threads and allocate nothing. When you do compare, time apples-to-apples: include the array-generation cost in the pre-draw timing, not just the jitted loop.

```{note}
This bookkeeping — tracking which thread owns which RNG state — is one reason the lectures are migrating toward JAX, where `jax.random`'s explicit key splitting makes parallel-safe random number generation the default rather than something to defend. See the {ref}`JAX <styleguide:jax>` style guide.
```

### Updating an existing lecture

When migrating a lecture, after rebuilding compare the rendered preview against the live site. Figures will differ in exact values (PCG64 vs MT19937) but the **shape, scale and qualitative behavior** should match — and the surrounding narrative should still hold. Flag in the PR if it doesn't.

```{seealso}
See [QuantEcon/meta#299](https://github.com/QuantEcon/meta/issues/299) for the migration tracker, and [`lecture-python-programming#538`](https://github.com/QuantEcon/lecture-python-programming/pull/538) / [`#541`](https://github.com/QuantEcon/lecture-python-programming/pull/541) for worked examples ([`#550`](https://github.com/QuantEcon/lecture-python-programming/pull/550) for the Numba parallel cases). NumPy background: [Random sampling docs](https://numpy.org/doc/stable/reference/random/index.html), [migration guide](https://numpy.org/doc/stable/reference/random/new-or-different.html), [NEP 19](https://numpy.org/neps/nep-0019-rng-policy.html).
```

## Reading data

Read data in one plain call, with no timeout, status check or retry.
The rule and the reason for it are on the
{ref}`Data page <styleguide:datasets:plain-read>`.

## Binary packages with Python frontends

The [graphviz](https://pypi.org/project/graphviz/) package is a Python interface
to a local installation of [graphviz](https://www.graphviz.org) and is useful
for rendering `DOT` source code. 

If you need to use `graphviz` you should:

1. Add `!pip install graphviz` to the install cell at the top of your lecture
2. Check if `graphviz` is getting installed in `.github/workflows/ci.yml` for preview builds
3. Add the below `warning` admonition to your lecture.

````md
```{admonition} graphviz
:class: warning
If you are running this lecture locally it requires [graphviz](https://www.graphviz.org)
to be installed on your computer. Installation instructions for graphviz can be found
[here](https://www.graphviz.org/download/) 
```
````

which will render as

```{admonition} graphviz
:class: warning
If you are running this lecture locally it requires [graphviz](https://www.graphviz.org)
to be installed on your computer. Installation instructions for graphviz can be found
[here](https://www.graphviz.org/download/) 
```

## Performance timing patterns

### Timer context manager

**Use the modern `qe.Timer()` context manager instead of manual timing patterns.**

The QuantEcon library provides a `Timer` context manager that replaces older timing approaches like `tic`/`tac`/`toc` functions with cleaner, more reliable syntax.

**❌ Avoid: Manual timing patterns**
```python
import time

# Old pattern - verbose and error-prone
start_time = time.time()
result = expensive_computation()
end_time = time.time()
print(f"Elapsed time: {(end_time - start_time) * 1000:.6f} ms")
```

**✅ Preferred: Timer context manager**
```python
import quantecon as qe

# Modern pattern - clean and reliable
with qe.Timer():
    result = expensive_computation()
# Output: 0.0500 seconds elapsed
```

### Timer features and usage patterns

The `Timer` context manager supports various usage patterns:

#### Basic timing
```python
import quantecon as qe

with qe.Timer():
    result = expensive_computation()
# Output: 0.0500 seconds elapsed
```

#### Custom messages and units
```python
# Custom message with milliseconds
with qe.Timer("Computing eigenvalues", unit="milliseconds"):
    eigenvals = compute_eigenvalues(matrix)
# Output: Computing eigenvalues: 50.2500 ms elapsed

# Microseconds for very fast operations
with qe.Timer("Quick calculation", unit="microseconds"):
    result = simple_operation()
# Output: Quick calculation: 125.4000 μs elapsed
```

#### Silent mode for method comparison
```python
# Store timing without printing for performance comparisons
timer = qe.Timer(verbose=False)
with timer:
    result = expensive_computation()
elapsed_time = timer.elapsed  # Access stored time

# Compare multiple methods
methods = [method_a, method_b, method_c]
timers = []

for method in methods:
    timer = qe.Timer(f"{method.__name__}", verbose=False)
    with timer:
        method(data)
    timers.append((method.__name__, timer.elapsed))

# Find fastest method
fastest = min(timers, key=lambda x: x[1])
print(f"Fastest method: {fastest[0]} ({fastest[1]:.6f}s)")
```

#### Precision control
```python
# Control decimal places in output
with qe.Timer("High precision timing", precision=8):
    result = computation()
# Output: High precision timing: 0.12345678 seconds elapsed
```

### Migration from legacy patterns

**Replace `tic`/`tac`/`toc` patterns:**

```python
# Old approach
from quantecon.util.timing import tic, tac, toc

tic()
result = computation()
toc()

# New approach
with qe.Timer():
    result = computation()
```

```{note}
The `tic`/`tac`/`toc` functions are deprecated as of `QuantEcon.py` 0.12.0 and emit a `DeprecationWarning`; they are scheduled for removal in v1.0. Use the `Timer` context manager instead.
```

### Reporting timings in prose

**Avoid hard-coded speed figures in lecture text.** Statements like "the code runs around 150 times faster" or "parallelization gives a factor of 2 or 3" go stale as hardware, library versions, and the surrounding code change — and nobody remembers to re-measure them. Use qualitative language ("substantially faster", "a modest but worthwhile speed gain") and let the executed cell outputs speak for themselves.

**Compare like with like.** When prose compares the speed of two approaches, make sure the timed cells measure the same amount of work. A common trap: timing only the jitted loop for one approach while the other pays for its setup (e.g. random number generation) inside the timed region. If the comparison includes setup for one side, include it for both.

### Statistical timing with `qe.timeit()`

**Use `qe.timeit()` for statistical performance analysis across multiple runs.**

The QuantEcon library provides a `timeit` function that runs code several times and reports the average, minimum and maximum time, making it ideal for rigorous performance benchmarking.

#### Key features

- **Multiple runs**: Automatically executes code multiple times to reduce noise
- **Summary statistics**: Reports the average, minimum and maximum execution times
- **Flexible input**: Accepts functions, callables, or lambda expressions
- **Customizable**: Control the number of runs, the unit and the precision

#### Basic usage

```python
import quantecon as qe
import numpy as np

rng = np.random.default_rng(1234)

# Define a function to benchmark
def matrix_multiplication():
    A = rng.random((100, 100))
    B = rng.random((100, 100))
    return A @ B

# Time 100 runs and print a one-line summary
qe.timeit(matrix_multiplication, runs=100, stats_only=True)
# Output: Average: ..., Minimum: ..., Maximum: ...

# Return the timings instead, for further analysis
results = qe.timeit(matrix_multiplication, runs=100, results=True, verbose=False)
print(results['average'])
```

#### Using lambda functions

````{tip}
Use `lambda:` to pass functions with arguments or create inline benchmarks:

```python
# Benchmark function with arguments
data = rng.random((1000, 1000))
qe.timeit(lambda: np.linalg.eig(data), runs=50, stats_only=True)

# Benchmark inline code
qe.timeit(lambda: np.sort(rng.random(1000)), runs=100, stats_only=True)
```

This pattern is particularly useful when you need to pass specific arguments or test variations of the same algorithm.
````

#### Comparison with Jupyter `%timeit`

While Jupyter's `%timeit` magic command is convenient for interactive exploration, `qe.timeit()` offers several advantages for programmatic benchmarking:

| Feature | `%timeit` | `qe.timeit()` |
|---------|-----------|---------------|
| **Environment** | IPython and Jupyter only | Any Python environment |
| **Return value** | Prints, or returns a `TimeitResult` with `-o` | Prints, or returns a dictionary of timings with `results=True` |
| **Integration** | Interactive | Programmatic workflows |
| **Automation** | Manual | Scriptable comparisons |
| **Statistics** | Mean and standard deviation | Average, minimum and maximum |
